import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import {
  deleteCapsuleData,
  mutateDb,
  sanitizeUserProfile,
} from "@/lib/backend/local-store";
import { deleteVaultFiles } from "@/lib/backend/vault";
import type {
  NotificationPrefs,
  PetCompanion,
  PetSpecies,
  ThemeConfig,
} from "@/lib/types";

const ALLOWED_PET_SPECIES = new Set<PetSpecies>([
  "cat",
  "bunny",
  "fox",
  "puppy",
  "bird",
]);

export async function PATCH(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      displayName?: string;
      intro?: string;
      avatarMediaId?: string | null;
      theme?: Partial<ThemeConfig>;
      customCategories?: string[];
      notificationPrefs?: Partial<NotificationPrefs>;
      pets?: PetCompanion[];
      petsEnabled?: boolean;
    };

    const updated = await mutateDb((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return null;

      if (typeof body.displayName === "string" && body.displayName.trim()) {
        user.displayName = body.displayName.trim().slice(0, 80);
      }
      if (typeof body.intro === "string") {
        user.intro = body.intro.trim().slice(0, 280);
      }
      if (body.avatarMediaId !== undefined) {
        if (body.avatarMediaId === null) {
          user.avatarMediaId = null;
        } else if (
          typeof body.avatarMediaId === "string" &&
          db.media.some(
            (m) => m.id === body.avatarMediaId && m.ownerId === userId
          )
        ) {
          user.avatarMediaId = body.avatarMediaId;
        }
      }
      if (body.theme) {
        user.theme = { ...user.theme, ...body.theme };
      }
      if (Array.isArray(body.customCategories)) {
        user.customCategories = body.customCategories
          .map((c) => c.trim())
          .filter(Boolean)
          .slice(0, 20);
      }
      if (body.notificationPrefs) {
        user.notificationPrefs = {
          ...user.notificationPrefs,
          ...body.notificationPrefs,
        };
      }
      if (Array.isArray(body.pets)) {
        user.pets = body.pets
          .filter(
            (p) =>
              p &&
              typeof p.id === "string" &&
              typeof p.name === "string" &&
              ALLOWED_PET_SPECIES.has(p.species)
          )
          .slice(0, 6)
          .map((p) => ({
            id: p.id.slice(0, 48),
            name: p.name.trim().toLowerCase().slice(0, 24) || p.species,
            species: p.species,
            color:
              typeof p.color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(p.color)
                ? p.color
                : "#8c9680",
            enabled: Boolean(p.enabled),
            createdAt:
              typeof p.createdAt === "string"
                ? p.createdAt
                : new Date().toISOString(),
          }));
      }
      if (typeof body.petsEnabled === "boolean") {
        user.petsEnabled = body.petsEnabled;
      }
      return sanitizeUserProfile(user, userId);
    });

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  const pathsToDelete = await mutateDb((db) => {
    const removed: (string | null)[] = [];
    const ownedCapsules = db.capsules.filter((c) => c.ownerId === userId);
    for (const c of ownedCapsules) {
      removed.push(...deleteCapsuleData(db, c.id));
    }

    const strayMedia = db.media.filter((m) => m.ownerId === userId);
    for (const m of strayMedia) {
      if (m.storagePath) removed.push(m.storagePath);
    }
    db.media = db.media.filter((m) => m.ownerId !== userId);
    db.contributions = db.contributions.filter((c) => c.authorId !== userId);
    db.contributors = db.contributors.filter((c) => c.userId !== userId);
    db.invitations = db.invitations.filter((i) => i.createdBy !== userId);
    db.milestones = db.milestones.filter((m) => m.ownerId !== userId);
    db.calendarNotes = db.calendarNotes.filter((n) => n.ownerId !== userId);
    db.notifications = db.notifications.filter((n) => n.userId !== userId);
    db.users = db.users.filter((u) => u.id !== userId);
    return removed;
  });

  await deleteVaultFiles(pathsToDelete);

  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
