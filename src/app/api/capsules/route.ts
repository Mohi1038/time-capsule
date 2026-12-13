import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import {
  buildCapsuleView,
  isUserCapsuleMember,
  mutateDb,
  readDb,
} from "@/lib/backend/local-store";
import type {
  CapsuleStatus,
  EntryKind,
  LetterFont,
  MilestoneType,
  MusicAttachment,
  StoryBlock,
  VisibilityMode,
} from "@/lib/types";

const VALID_FONTS = new Set<LetterFont>([
  "serif",
  "editorial",
  "sans",
  "typewriter",
  "handwriting",
  "note",
]);

function normalizeFont(f?: string): LetterFont {
  return VALID_FONTS.has(f as LetterFont) ? (f as LetterFont) : "serif";
}

function deriveTextFromBlocks(blocks?: StoryBlock[]): string {
  if (!Array.isArray(blocks)) return "";
  return blocks
    .filter((b): b is Extract<StoryBlock, { type: "paragraph" }> => b.type === "paragraph")
    .map((b) => b.text)
    .filter(Boolean)
    .join("\n\n");
}

function deriveMusicFromBlocks(blocks?: StoryBlock[]): MusicAttachment | null {
  if (!Array.isArray(blocks)) return null;
  const song = blocks.find(
    (b): b is Extract<StoryBlock, { type: "song" }> => b.type === "song" && Boolean(b.title.trim())
  );
  if (!song) return null;
  return {
    title: song.title,
    artist: song.artist,
    url: song.url,
    note: song.note,
    provider: song.provider ?? "other",
    artworkUrl: song.artworkUrl,
    previewUrl: song.previewUrl,
  };
}

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const statusFilter = searchParams.get("status") ?? "all";
  const categoryFilter = searchParams.get("category") ?? "";
  const query = (searchParams.get("q") ?? "").trim().toLowerCase();
  const scope = searchParams.get("scope") ?? "all";

  const db = await readDb();
  let capsules = db.capsules.filter((c) => isUserCapsuleMember(db, c, userId));

  if (scope === "shared") {
    capsules = capsules.filter((c) => c.isCollaborative);
  } else if (scope === "mine") {
    capsules = capsules.filter((c) => c.ownerId === userId);
  }

  if (categoryFilter && categoryFilter !== "all") {
    capsules = capsules.filter((c) => c.category === categoryFilter);
  }

  if (query) {
    capsules = capsules.filter(
      (c) =>
        c.title.toLowerCase().includes(query) ||
        c.openingMessage.toLowerCase().includes(query) ||
        c.category.toLowerCase().includes(query) ||
        c.milestoneLabel.toLowerCase().includes(query)
    );
  }

  let views = capsules.map((c) => buildCapsuleView(db, c, userId));

  if (statusFilter === "ready") {
    views = views.filter(
      (v) => v.capsule.status === "sealed" && v.isUnlockable
    );
  } else if (statusFilter === "sealed") {
    views = views.filter(
      (v) => v.capsule.status === "sealed" && !v.isUnlockable
    );
  } else if (statusFilter === "draft") {
    views = views.filter((v) => v.capsule.status === "draft");
  } else if (statusFilter === "opened") {
    views = views.filter((v) => v.capsule.status === "opened");
  } else if (statusFilter === "journal") {
    views = views.filter((v) => v.capsule.entryKind === "journal");
  } else if (statusFilter === "shared") {
    views = views.filter((v) => v.capsule.isCollaborative);
  }

  views.sort(
    (a, b) =>
      Date.parse(b.capsule.updatedAt) - Date.parse(a.capsule.updatedAt)
  );

  return NextResponse.json({ capsules: views });
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      title?: string;
      openingMessage?: string;
      category?: string;
      milestoneType?: MilestoneType;
      milestoneLabel?: string;
      unlockAt?: string;
      status?: "draft" | "sealed" | "opened";
      entryKind?: EntryKind;
      isCollaborative?: boolean;
      visibilityMode?: VisibilityMode;
      letterBody?: string;
      blocks?: StoryBlock[];
      letterFont?: LetterFont;
      music?: MusicAttachment | null;
      notes?: string[];
      mediaIds?: string[];
      coverMediaId?: string | null;
      mediaCaptions?: Record<string, string>;
    };

    const title = (body.title ?? "").trim() || "untitled";
    const entryKind: EntryKind =
      body.entryKind === "journal" ? "journal" : "capsule";
    const status: CapsuleStatus =
      entryKind === "journal"
        ? "opened"
        : body.status === "sealed"
        ? "sealed"
        : "draft";
    const nowDefault = new Date().toISOString();
    const unlockAt =
      entryKind === "journal"
        ? nowDefault
        : body.unlockAt && !Number.isNaN(Date.parse(body.unlockAt))
        ? new Date(body.unlockAt).toISOString()
        : new Date(Date.now() + 7 * 86_400_000).toISOString();

    const view = await mutateDb((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return null;

      const nowIso = new Date().toISOString();
      const capsuleId = crypto.randomUUID();
      const contribId = crypto.randomUUID();
      const letterFont: LetterFont = normalizeFont(body.letterFont);

      const capsule = {
        id: capsuleId,
        ownerId: userId,
        title: title.slice(0, 140),
        openingMessage: (body.openingMessage ?? "").trim().slice(0, 500),
        category: (body.category ?? "").trim() || "field notes",
        milestoneType: body.milestoneType ?? "none",
        milestoneLabel: (body.milestoneLabel ?? "").trim().slice(0, 120),
        status,
        entryKind,
        unlockAt,
        sealedAt: status === "sealed" || status === "opened" ? nowIso : null,
        openedAt: status === "opened" ? nowIso : null,
        coverMediaId: body.coverMediaId ?? null,
        coverDemoPath: null,
        isCollaborative: Boolean(body.isCollaborative),
        visibilityMode:
          body.visibilityMode === "shared_open"
            ? ("shared_open" as const)
            : ("private_envelopes" as const),
        letterFont,
        isDemo: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const derivedBody =
        (body.letterBody ?? "").trim() || deriveTextFromBlocks(body.blocks);
      const derivedMusic = body.music?.title
        ? body.music
        : deriveMusicFromBlocks(body.blocks);

      const hasContent =
        Boolean(derivedBody) ||
        Boolean(derivedMusic?.title) ||
        (body.mediaIds?.length ?? 0) > 0 ||
        (body.blocks?.length ?? 0) > 0;

      const contribution = {
        id: contribId,
        capsuleId,
        authorId: userId,
        authorName: user.displayName,
        letterBody: derivedBody,
        blocks: Array.isArray(body.blocks) ? body.blocks : undefined,
        letterFont,
        music: derivedMusic,
        notes: Array.isArray(body.notes) ? body.notes.filter(Boolean) : [],
        isPrivateUntilUnlock: capsule.visibilityMode === "private_envelopes",
        sealedAt: status === "sealed" ? nowIso : null,
        updatedAt: nowIso,
      };

      db.capsules.push(capsule);
      db.contributions.push(contribution);
      db.contributors.push({
        id: crypto.randomUUID(),
        capsuleId,
        userId,
        email: user.email,
        displayName: user.displayName,
        role: "owner",
        status: status === "sealed" && hasContent ? "contributed" : "joined",
        joinedAt: nowIso,
      });

      if (Array.isArray(body.mediaIds)) {
        for (const mId of body.mediaIds) {
          const mediaItem = db.media.find(
            (m) => m.id === mId && m.ownerId === userId
          );
          if (mediaItem) {
            mediaItem.capsuleId = capsuleId;
            mediaItem.contributionId = contribId;
            mediaItem.isCover = mId === body.coverMediaId;
            if (body.mediaCaptions && typeof body.mediaCaptions[mId] === "string") {
              mediaItem.caption = body.mediaCaptions[mId].slice(0, 240);
            }
          }
        }
        // Auto-pick first photo as cover if none chosen
        if (!capsule.coverMediaId) {
          const firstPhoto = db.media.find(
            (m) => m.capsuleId === capsuleId && m.kind === "photo"
          );
          if (firstPhoto) {
            firstPhoto.isCover = true;
            capsule.coverMediaId = firstPhoto.id;
          }
        }
      }

      // If milestone is tagged, ensure a matching milestone exists in Almanac
      if (
        status === "sealed" &&
        capsule.milestoneType !== "none" &&
        capsule.milestoneLabel
      ) {
        const dateKey = unlockAt.slice(0, 10);
        const already = db.milestones.some(
          (ms) => ms.ownerId === userId && ms.linkedCapsuleId === capsuleId
        );
        if (!already) {
          db.milestones.push({
            id: crypto.randomUUID(),
            ownerId: userId,
            title: capsule.milestoneLabel,
            date: dateKey,
            type: capsule.milestoneType,
            recurringYearly:
              capsule.milestoneType === "birthday" ||
              capsule.milestoneType === "anniversary" ||
              capsule.milestoneType === "new_year",
            note: capsule.openingMessage,
            linkedCapsuleId: capsuleId,
            createdAt: nowIso,
          });
        }
      }

      return buildCapsuleView(db, capsule, userId);
    });

    if (!view) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ capsule: view }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid capsule payload" }, { status: 400 });
  }
}
