import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type {
  CalendarNote,
  Capsule,
  CapsuleContribution,
  CapsuleContributor,
  CapsuleInvitation,
  CapsuleMedia,
  CapsuleView,
  Milestone,
  NotificationItem,
  UserProfile,
} from "@/lib/types";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PETS,
  DEFAULT_THEME_CONFIG,
} from "@/lib/types";
import { DATA_DIR } from "./vault";
import { DEMO_EMAIL, isDemoUserId } from "@/lib/demo";
import { signMediaUrl } from "./media-signer";
import {
  createSupabaseAdminClient,
  isSupabaseBackendEnabled,
} from "@/lib/supabase/client";
import {
  canonicalEnvelopeBytes,
  createUserPqKeyBundle,
  getPqSecurityMetadata,
  pqDecryptForMaster,
  pqEncryptForMaster,
  pqSignBytes,
  verifyEnvelopeSignature,
  type PqHybridEnvelope,
  type PqSignatureBlock,
  type UserPqKeyBundle,
} from "@/lib/crypto/post-quantum";

export interface StoredUser extends UserProfile {
  passwordHash: string;
  pqKeys?: UserPqKeyBundle;
}

export interface LocalDatabase {
  users: StoredUser[];
  capsules: Capsule[];
  contributions: CapsuleContribution[];
  media: CapsuleMedia[];
  contributors: CapsuleContributor[];
  invitations: CapsuleInvitation[];
  milestones: Milestone[];
  calendarNotes: CalendarNote[];
  notifications: NotificationItem[];
}

const LEGACY_DB_PATH = path.join(DATA_DIR, "db.json");
const DB_PATH = path.join(DATA_DIR, "db.pq.enc");

interface EncryptedDbFile {
  v: 1;
  envelope: PqHybridEnvelope;
  signature: PqSignatureBlock;
}

export function ensureUserPqKeys(user: StoredUser): UserPqKeyBundle {
  if (user.pqKeys && user.pqKeys.wrappedSecrets && user.pqKeys.userId === user.id) {
    return user.pqKeys;
  }
  const bundle = createUserPqKeyBundle(user.id);
  user.pqKeys = bundle;
  return bundle;
}

function emptyDb(): LocalDatabase {
  return {
    users: [],
    capsules: [],
    contributions: [],
    media: [],
    contributors: [],
    invitations: [],
    milestones: [],
    calendarNotes: [],
    notifications: [],
  };
}

function normalizeDb(parsed: Partial<LocalDatabase>): LocalDatabase {
  return {
    users: parsed.users ?? [],
    capsules: parsed.capsules ?? [],
    contributions: parsed.contributions ?? [],
    media: parsed.media ?? [],
    contributors: parsed.contributors ?? [],
    invitations: parsed.invitations ?? [],
    milestones: parsed.milestones ?? [],
    calendarNotes: parsed.calendarNotes ?? [],
    notifications: parsed.notifications ?? [],
  };
}

function readDbRaw(): LocalDatabase {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, "utf8");
      const encrypted = JSON.parse(raw) as EncryptedDbFile;
      if (encrypted?.v === 1 && encrypted.envelope && encrypted.signature) {
        if (
          !verifyEnvelopeSignature(
            encrypted.envelope,
            encrypted.signature.signature
          )
        ) {
          throw new Error("Post-quantum DB signature verification failed.");
        }
        const plaintext = pqDecryptForMaster(encrypted.envelope, "tc-db-v1");
        return normalizeDb(
          JSON.parse(plaintext.toString("utf8")) as Partial<LocalDatabase>
        );
      }
    } catch {
      return emptyDb();
    }
  }

  if (fs.existsSync(LEGACY_DB_PATH)) {
    try {
      const raw = fs.readFileSync(LEGACY_DB_PATH, "utf8");
      const normalized = normalizeDb(JSON.parse(raw) as Partial<LocalDatabase>);
      writeDbRaw(normalized);
      return normalized;
    } catch {
      return emptyDb();
    }
  }

  const fresh = emptyDb();
  writeDbRaw(fresh);
  return fresh;
}

function writeDbRaw(db: LocalDatabase) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  for (const u of db.users) {
    ensureUserPqKeys(u);
  }
  const plaintext = Buffer.from(JSON.stringify(db), "utf8");
  const envelope = pqEncryptForMaster(plaintext, "tc-db-v1");
  const signature = pqSignBytes(canonicalEnvelopeBytes(envelope));
  const payload: EncryptedDbFile = { v: 1, envelope, signature };

  const tmpPath = `${DB_PATH}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload), { mode: 0o600 });
  fs.renameSync(tmpPath, DB_PATH);

  if (fs.existsSync(LEGACY_DB_PATH)) {
    try {
      fs.unlinkSync(LEGACY_DB_PATH);
    } catch {
      // ignore cleanup error
    }
  }
}

let lockChain: Promise<unknown> = Promise.resolve();

async function readSupabaseDb(): Promise<{
  db: LocalDatabase;
  version: number | null;
}> {
  const admin = createSupabaseAdminClient();
  if (!admin) throw new Error("Supabase admin client unavailable.");

  const { data, error } = await admin
    .from("tc_vault_state")
    .select("version, ciphertext_envelope, pq_signature")
    .eq("id", "primary")
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase state read failed: ${error.message}`);
  }
  if (!data) {
    return { db: emptyDb(), version: null };
  }

  const envelope = data.ciphertext_envelope as PqHybridEnvelope;
  const sigBlock = data.pq_signature as PqSignatureBlock;
  if (!sigBlock?.signature || !verifyEnvelopeSignature(envelope, sigBlock.signature)) {
    throw new Error("Post-quantum Supabase database signature mismatch.");
  }

  const plaintext = pqDecryptForMaster(envelope, "tc-db-v1");
  return {
    db: normalizeDb(
      JSON.parse(plaintext.toString("utf8")) as Partial<LocalDatabase>
    ),
    version: Number(data.version),
  };
}

async function writeSupabaseDb(
  db: LocalDatabase,
  expectedVersion: number | null
): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (!admin) throw new Error("Supabase admin client unavailable.");

  for (const u of db.users) {
    ensureUserPqKeys(u);
  }
  const plaintext = Buffer.from(JSON.stringify(db), "utf8");
  const envelope = pqEncryptForMaster(plaintext, "tc-db-v1");
  const signature = pqSignBytes(canonicalEnvelopeBytes(envelope));
  const nowIso = new Date().toISOString();

  if (expectedVersion === null) {
    const { error } = await admin.from("tc_vault_state").insert({
      id: "primary",
      version: 1,
      ciphertext_envelope: envelope,
      pq_signature: signature,
      updated_at: nowIso,
    });
    if (!error) return true;
    // Another request inserted first (unique PK conflict) -> retry via CAS
    if (error.code === "23505") return false;
    throw new Error(`Supabase state insert failed: ${error.message}`);
  }

  const { data, error } = await admin
    .from("tc_vault_state")
    .update({
      version: expectedVersion + 1,
      ciphertext_envelope: envelope,
      pq_signature: signature,
      updated_at: nowIso,
    })
    .eq("id", "primary")
    .eq("version", expectedVersion)
    .select("version");

  if (error) {
    throw new Error(`Supabase state update failed: ${error.message}`);
  }
  return Array.isArray(data) && data.length === 1;
}

export async function readDb(): Promise<LocalDatabase> {
  if (isSupabaseBackendEnabled()) {
    const { db } = await readSupabaseDb();
    return db;
  }
  return lockChain.then(() => readDbRaw());
}

export async function mutateDb<T>(
  fn: (db: LocalDatabase) => Promise<T> | T
): Promise<T> {
  if (isSupabaseBackendEnabled()) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const { db, version } = await readSupabaseDb();
      const result = await fn(db);
      const saved = await writeSupabaseDb(db, version);
      if (saved) return result;
    }
    throw new Error("Database write conflict — please retry.");
  }

  const next = lockChain.then(async () => {
    const db = readDbRaw();
    const result = await fn(db);
    writeDbRaw(db);
    return result;
  });
  lockChain = next.catch(() => {});
  return next;
}

export function sanitizeUserProfile(
  user: StoredUser,
  viewerId?: string
): UserProfile {
  const { passwordHash: _pw, pqKeys, ...profile } = user;
  void _pw;
  const avatarUrl =
    profile.avatarMediaId && viewerId
      ? signMediaUrl(profile.avatarMediaId, viewerId)
      : null;
  return {
    ...profile,
    theme: { ...DEFAULT_THEME_CONFIG, ...profile.theme },
    customCategories:
      profile.customCategories && profile.customCategories.length > 0
        ? profile.customCategories
        : [...DEFAULT_CATEGORIES],
    notificationPrefs: {
      ...DEFAULT_NOTIFICATION_PREFS,
      ...profile.notificationPrefs,
    },
    pets: Array.isArray(profile.pets) ? profile.pets : [...DEFAULT_PETS],
    petsEnabled: profile.petsEnabled ?? true,
    isDemoAccount: isDemoUserId(user.id) || user.email === DEMO_EMAIL,
    security: getPqSecurityMetadata(pqKeys),
    avatarUrl,
  };
}

export function resolveMediaUrl(
  m: CapsuleMedia,
  viewerId: string
): string | undefined {
  if (m.demoPath) return m.demoPath;
  if (m.storagePath) return signMediaUrl(m.id, viewerId);
  return undefined;
}

export function isUserCapsuleMember(
  db: LocalDatabase,
  capsule: Capsule,
  userId: string
): boolean {
  if (capsule.ownerId === userId) return true;
  return db.contributors.some(
    (c) => c.capsuleId === capsule.id && c.userId === userId
  );
}

export function buildCapsuleView(
  db: LocalDatabase,
  capsule: Capsule,
  viewerId: string
): CapsuleView {
  const now = Date.now();
  const unlockMs = Date.parse(capsule.unlockAt);
  const isUnlockable = Number.isNaN(unlockMs) ? true : now >= unlockMs;
  const isLocked = capsule.status === "sealed" && !isUnlockable;

  const owner = db.users.find((u) => u.id === capsule.ownerId);
  const contributors = db.contributors.filter(
    (c) => c.capsuleId === capsule.id
  );
  const invitations =
    capsule.ownerId === viewerId
      ? db.invitations.filter(
          (inv) => inv.capsuleId === capsule.id && !inv.revokedAt
        )
      : [];

  const allContributions = db.contributions.filter(
    (c) => c.capsuleId === capsule.id
  );
  const allMedia = db.media.filter((m) => m.capsuleId === capsule.id);

  // Determine cover URL (outer envelope art is allowed for members even while sealed)
  let coverUrl: string | null = capsule.coverDemoPath ?? null;
  if (!coverUrl && capsule.coverMediaId) {
    const coverItem = allMedia.find((m) => m.id === capsule.coverMediaId);
    if (coverItem) {
      coverUrl = resolveMediaUrl(coverItem, viewerId) ?? null;
    }
  }
  if (!coverUrl) {
    const fallbackCover = allMedia.find((m) => m.isCover && m.kind === "photo");
    if (fallbackCover) {
      coverUrl = resolveMediaUrl(fallbackCover, viewerId) ?? null;
    }
  }

  const rawMyContribution =
    allContributions.find((c) => c.authorId === viewerId) ?? null;
  const rawMyMedia = allMedia.filter((m) => m.ownerId === viewerId);

  // STRICT SERVER-SIDE LOCK ENFORCEMENT:
  // If sealed & locked (now < unlockAt):
  // - Never expose other people's contributions or media.
  // - For drafts OR an unsealed individual contribution in a collaborative capsule,
  //   allow the author to see/edit their own work.
  // - Once a contribution/capsule is sealed & locked, return empty contents until unlockAt!
  const canRevealFull =
    capsule.status === "opened" ||
    capsule.status === "draft" ||
    (capsule.status === "sealed" && isUnlockable);

  const hydrateContribution = (
    c: CapsuleContribution
  ): CapsuleContribution => {
    if (!c.blocks) return c;
    return {
      ...c,
      blocks: c.blocks.map((b) => {
        if (
          b.type === "photo" ||
          b.type === "audio" ||
          b.type === "video" ||
          b.type === "file"
        ) {
          const mediaItem = allMedia.find((m) => m.id === b.mediaId);
          return {
            ...b,
            url: mediaItem ? resolveMediaUrl(mediaItem, viewerId) : b.url,
          };
        }
        return b;
      }),
    };
  };

  const visibleContributions: CapsuleContribution[] = (
    canRevealFull
      ? allContributions
      : capsule.visibilityMode === "shared_open"
      ? allContributions
      : []
  ).map(hydrateContribution);

  const visibleMedia: CapsuleMedia[] = (
    canRevealFull
      ? allMedia
      : capsule.visibilityMode === "shared_open"
      ? allMedia
      : []
  ).map((m) => ({
    ...m,
    url: resolveMediaUrl(m, viewerId),
  }));

  const canSeeMyOwnEditable =
    canRevealFull ||
    (rawMyContribution !== null && rawMyContribution.sealedAt === null);

  const myContribution =
    canSeeMyOwnEditable && rawMyContribution
      ? hydrateContribution(rawMyContribution)
      : null;
  const myMedia = canSeeMyOwnEditable
    ? rawMyMedia.map((m) => ({
        ...m,
        url: resolveMediaUrl(m, viewerId),
      }))
    : [];

  return {
    capsule,
    ownerName: owner?.displayName ?? "Someone",
    coverUrl,
    isLocked,
    isUnlockable,
    myRole: capsule.ownerId === viewerId ? "owner" : "contributor",
    contributors,
    invitations,
    contributions: visibleContributions,
    media: visibleMedia,
    myContribution,
    myMedia,
    contentSummary: {
      contributorCount: Math.max(1, contributors.length),
      contributedCount:
        contributors.filter((c) => c.status === "contributed").length ||
        allContributions.filter((c) => c.sealedAt !== null).length,
      photoCount: allMedia.filter((m) => m.kind === "photo").length,
      audioCount: allMedia.filter((m) => m.kind === "audio").length,
      videoCount: allMedia.filter((m) => m.kind === "video").length,
      hasMusic: allContributions.some((c) => Boolean(c.music?.title)),
    },
  };
}

export function hydrateCalendarNotes(
  db: LocalDatabase,
  notes: CalendarNote[],
  viewerId: string
): CalendarNote[] {
  return notes.map((n) => {
    if (!n.audioMediaId) return n;
    const item = db.media.find((m) => m.id === n.audioMediaId);
    return {
      ...n,
      audioUrl: item ? resolveMediaUrl(item, viewerId) ?? null : null,
    };
  });
}

export function deleteCapsuleData(
  db: LocalDatabase,
  capsuleId: string
): string[] {
  const removedPaths: string[] = [];
  const mediaToDelete = db.media.filter((m) => m.capsuleId === capsuleId);
  for (const m of mediaToDelete) {
    if (m.storagePath) removedPaths.push(m.storagePath);
  }
  db.media = db.media.filter((m) => m.capsuleId !== capsuleId);
  db.contributions = db.contributions.filter((c) => c.capsuleId !== capsuleId);
  db.contributors = db.contributors.filter((c) => c.capsuleId !== capsuleId);
  db.invitations = db.invitations.filter((inv) => inv.capsuleId !== capsuleId);
  db.capsules = db.capsules.filter((c) => c.id !== capsuleId);
  return removedPaths;
}

export function syncAutoNotificationsForUser(
  db: LocalDatabase,
  userId: string
) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) return;
  const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...user.notificationPrefs };
  if (!prefs.openingReminders) return;

  const now = Date.now();
  const userCapsules = db.capsules.filter((c) =>
    isUserCapsuleMember(db, c, userId)
  );

  for (const c of userCapsules) {
    if (c.status !== "sealed") continue;
    const unlockMs = Date.parse(c.unlockAt);
    if (Number.isNaN(unlockMs)) continue;

    if (now >= unlockMs) {
      const exists = db.notifications.some(
        (n) =>
          n.userId === userId &&
          n.type === "unlock_ready" &&
          n.href === `/capsules/${c.id}`
      );
      if (!exists) {
        db.notifications.unshift({
          id: crypto.randomUUID(),
          userId,
          type: "unlock_ready",
          title: `ready to open: ${c.title}`,
          body: "this capsule is ready whenever you want to read it.",
          href: `/capsules/${c.id}`,
          readAt: null,
          createdAt: new Date().toISOString(),
        });
      }
    } else if (unlockMs - now <= 7 * 86_400_000) {
      const exists = db.notifications.some(
        (n) =>
          n.userId === userId &&
          n.type === "unlock_upcoming" &&
          n.href === `/capsules/${c.id}`
      );
      if (!exists) {
        const days = Math.max(1, Math.ceil((unlockMs - now) / 86_400_000));
        db.notifications.unshift({
          id: crypto.randomUUID(),
          userId,
          type: "unlock_upcoming",
          title: `${c.title} opens in ${days} ${days === 1 ? "day" : "days"}`,
          body: "coming up on your calendar.",
          href: `/capsules/${c.id}`,
          readAt: null,
          createdAt: new Date().toISOString(),
        });
      }
    }
  }
}
