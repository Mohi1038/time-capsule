import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import {
  buildCapsuleView,
  isUserCapsuleMember,
  mutateDb,
} from "@/lib/backend/local-store";
import type { LetterFont, MusicAttachment, StoryBlock } from "@/lib/types";

export async function POST(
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
      letterBody?: string;
      blocks?: StoryBlock[];
      letterFont?: LetterFont;
      music?: MusicAttachment | null;
      notes?: string[];
      mediaIds?: string[];
      mediaCaptions?: Record<string, string>;
      seal?: boolean;
    };

    const result = await mutateDb((db) => {
      const capsule = db.capsules.find((c) => c.id === id);
      if (!capsule) return { error: "Capsule not found", status: 404 as const };
      if (!isUserCapsuleMember(db, capsule, userId)) {
        return { error: "Forbidden", status: 403 as const };
      }
      if (capsule.status === "opened") {
        return {
          error: "This capsule has already been opened.",
          status: 400 as const,
        };
      }

      const user = db.users.find((u) => u.id === userId);
      if (!user) return { error: "User not found", status: 404 as const };

      const nowIso = new Date().toISOString();
      let contrib = db.contributions.find(
        (c) => c.capsuleId === id && c.authorId === userId
      );

      if (contrib?.sealedAt && capsule.status === "sealed") {
        return {
          error: "Your individual envelope is already sealed.",
          status: 400 as const,
        };
      }

      if (!contrib) {
        contrib = {
          id: crypto.randomUUID(),
          capsuleId: id,
          authorId: userId,
          authorName: user.displayName,
          letterBody: "",
          letterFont: body.letterFont ?? capsule.letterFont,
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
            if (body.mediaCaptions && typeof body.mediaCaptions[mId] === "string") {
              mediaItem.caption = body.mediaCaptions[mId].slice(0, 240);
            }
          }
        }
      }

      if (body.seal) {
        contrib.sealedAt = nowIso;
        const contributorRow = db.contributors.find(
          (c) => c.capsuleId === id && c.userId === userId
        );
        if (contributorRow) {
          contributorRow.status = "contributed";
        }
        if (capsule.ownerId !== userId) {
          const owner = db.users.find((u) => u.id === capsule.ownerId);
          if (owner && owner.notificationPrefs?.collaborationUpdates !== false) {
            db.notifications.unshift({
              id: crypto.randomUUID(),
              userId: capsule.ownerId,
              type: "collaborator_contributed",
              title: `${user.displayName} sealed their envelope`,
              body: `A new contribution was tucked into "${capsule.title}".`,
              href: `/capsules/${id}`,
              readAt: null,
              createdAt: nowIso,
            });
          }
        }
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
