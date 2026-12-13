import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import {
  buildCapsuleView,
  deleteCapsuleData,
  isUserCapsuleMember,
  mutateDb,
  readDb,
} from "@/lib/backend/local-store";
import { deleteVaultFiles } from "@/lib/backend/vault";
import type {
  EntryKind,
  LetterFont,
  MilestoneType,
  MusicAttachment,
  StoryBlock,
  VisibilityMode,
} from "@/lib/types";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = await readDb();
  const capsule = db.capsules.find((c) => c.id === id);
  if (!capsule) {
    return NextResponse.json({ error: "Capsule not found" }, { status: 404 });
  }
  if (!isUserCapsuleMember(db, capsule, userId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ capsule: buildCapsuleView(db, capsule, userId) });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    const body = (await req.json()) as {
      action?: "save_draft" | "save_journal" | "seal";
      entryKind?: EntryKind;
      title?: string;
      openingMessage?: string;
      category?: string;
      milestoneType?: MilestoneType;
      milestoneLabel?: string;
      unlockAt?: string;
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

    const result = await mutateDb((db) => {
      const capsule = db.capsules.find((c) => c.id === id);
      if (!capsule) return { error: "Capsule not found", status: 404 as const };
      if (capsule.ownerId !== userId) {
        return { error: "Only the capsule owner can edit metadata.", status: 403 as const };
      }
      const isEditableJournal = capsule.entryKind === "journal";
      if (capsule.status !== "draft" && !isEditableJournal) {
        return {
          error: "sealed capsules cannot be edited.",
          status: 400 as const,
        };
      }

      const nowIso = new Date().toISOString();
      if (typeof body.title === "string") {
        capsule.title = body.title.trim() || "Untitled Keepsake";
      }
      if (typeof body.openingMessage === "string") {
        capsule.openingMessage = body.openingMessage.trim().slice(0, 500);
      }
      if (typeof body.category === "string" && body.category.trim()) {
        capsule.category = body.category.trim();
      }
      if (body.milestoneType) {
        capsule.milestoneType = body.milestoneType;
      }
      if (typeof body.milestoneLabel === "string") {
        capsule.milestoneLabel = body.milestoneLabel.trim().slice(0, 120);
      }
      if (body.unlockAt && !Number.isNaN(Date.parse(body.unlockAt))) {
        capsule.unlockAt = new Date(body.unlockAt).toISOString();
      }
      if (typeof body.isCollaborative === "boolean") {
        capsule.isCollaborative = body.isCollaborative;
      }
      if (body.visibilityMode) {
        capsule.visibilityMode = body.visibilityMode;
      }
      if (body.letterFont) {
        capsule.letterFont = body.letterFont;
      }
      if (body.coverMediaId !== undefined) {
        capsule.coverMediaId = body.coverMediaId;
      }

      let contrib = db.contributions.find(
        (c) => c.capsuleId === id && c.authorId === userId
      );
      if (!contrib) {
        const user = db.users.find((u) => u.id === userId);
        contrib = {
          id: crypto.randomUUID(),
          capsuleId: id,
          authorId: userId,
          authorName: user?.displayName ?? "Owner",
          letterBody: "",
          letterFont: capsule.letterFont,
          music: null,
          notes: [],
          isPrivateUntilUnlock: capsule.visibilityMode === "private_envelopes",
          sealedAt: null,
          updatedAt: nowIso,
        };
        db.contributions.push(contrib);
      }

      if (Array.isArray(body.blocks)) {
        contrib.blocks = body.blocks;
        const text = body.blocks
          .filter(
            (b): b is Extract<StoryBlock, { type: "paragraph" }> =>
              b.type === "paragraph"
          )
          .map((b) => b.text)
          .filter(Boolean)
          .join("\n\n");
        if (text) contrib.letterBody = text;
        const song = body.blocks.find(
          (b): b is Extract<StoryBlock, { type: "song" }> =>
            b.type === "song" && Boolean(b.title.trim())
        );
        if (song) {
          contrib.music = {
            title: song.title,
            artist: song.artist,
            url: song.url,
            note: song.note,
            provider: song.provider ?? "other",
            artworkUrl: song.artworkUrl,
            previewUrl: song.previewUrl,
          };
        }
      }
      if (typeof body.letterBody === "string" && !Array.isArray(body.blocks)) {
        contrib.letterBody = body.letterBody;
      }
      if (body.letterFont) {
        contrib.letterFont = body.letterFont;
      }
      if (body.music !== undefined) {
        contrib.music = body.music?.title ? body.music : null;
      }
      if (Array.isArray(body.notes)) {
        contrib.notes = body.notes.filter(Boolean);
      }
      contrib.updatedAt = nowIso;

      if (Array.isArray(body.mediaIds)) {
        for (const mId of body.mediaIds) {
          const mediaItem = db.media.find(
            (m) => m.id === mId && m.ownerId === userId
          );
          if (mediaItem) {
            mediaItem.capsuleId = id;
            mediaItem.contributionId = contrib.id;
            mediaItem.isCover = mId === capsule.coverMediaId;
            if (body.mediaCaptions && typeof body.mediaCaptions[mId] === "string") {
              mediaItem.caption = body.mediaCaptions[mId].slice(0, 240);
            }
          }
        }
      }

      if (body.action === "save_journal") {
        capsule.entryKind = "journal";
        capsule.status = "opened";
        capsule.sealedAt = capsule.sealedAt ?? nowIso;
        capsule.openedAt = capsule.openedAt ?? nowIso;
        contrib.sealedAt = contrib.sealedAt ?? nowIso;
      } else if (body.action === "seal") {
        capsule.entryKind = "capsule";
        capsule.status = "sealed";
        capsule.sealedAt = nowIso;
        capsule.openedAt = null;
        contrib.sealedAt = nowIso;
        const ownerRecord = db.contributors.find(
          (c) => c.capsuleId === id && c.userId === userId
        );
        if (ownerRecord) ownerRecord.status = "contributed";
      }

      capsule.updatedAt = nowIso;
      return { view: buildCapsuleView(db, capsule, userId) };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ capsule: result.view });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  const { id } = await context.params;
  const result = await mutateDb((db) => {
    const capsule = db.capsules.find((c) => c.id === id);
    if (!capsule) return { error: "Capsule not found", status: 404 as const };
    if (capsule.ownerId !== userId) {
      return { error: "Only the owner can delete a capsule.", status: 403 as const };
    }
    const paths = deleteCapsuleData(db, id);
    return { ok: true, paths };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  await deleteVaultFiles(result.paths);
  return NextResponse.json({ ok: true });
}
