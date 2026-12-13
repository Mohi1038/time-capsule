import crypto from "node:crypto";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import {
  ensureUserPqKeys,
  isUserCapsuleMember,
  mutateDb,
} from "@/lib/backend/local-store";
import { signMediaUrl } from "@/lib/backend/media-signer";
import { saveVaultFile } from "@/lib/backend/vault";
import type { MediaKind } from "@/lib/types";

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 25 MB limit." },
        { status: 413 }
      );
    }

    const kindRaw = String(form.get("kind") ?? "file");
    const kind: MediaKind =
      kindRaw === "photo" ||
      kindRaw === "audio" ||
      kindRaw === "video" ||
      kindRaw === "avatar"
        ? kindRaw
        : "file";
    const caption = String(form.get("caption") ?? "").slice(0, 240);
    const capsuleIdRaw = form.get("capsuleId");
    const capsuleId =
      typeof capsuleIdRaw === "string" && capsuleIdRaw ? capsuleIdRaw : null;

    const bytes = Buffer.from(await file.arrayBuffer());
    const ext = path.extname(file.name) || guessExtension(file.type);
    const mediaId = crypto.randomUUID();

    const uploadResult = await mutateDb(async (db) => {
      const uploader = db.users.find((u) => u.id === userId);
      if (!uploader) {
        return { error: "Unauthorized", status: 401 as const };
      }
      if (capsuleId) {
        const cap = db.capsules.find((c) => c.id === capsuleId);
        if (!cap || !isUserCapsuleMember(db, cap, userId)) {
          return {
            error: "Forbidden: not a member of this capsule.",
            status: 403 as const,
          };
        }
      }

      const userKeys = ensureUserPqKeys(uploader);
      const { storagePath } = await saveVaultFile(bytes, ext, {
        ownerId: userId,
        userKeys,
      });

      const record = {
        id: mediaId,
        capsuleId,
        contributionId: null,
        ownerId: userId,
        kind,
        filename: file.name || `upload${ext}`,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        caption,
        storagePath,
        demoPath: null,
        isCover: false,
        createdAt: new Date().toISOString(),
      };
      db.media.push(record);
      return { record };
    });

    if ("error" in uploadResult) {
      return NextResponse.json(
        { error: uploadResult.error },
        { status: uploadResult.status }
      );
    }

    return NextResponse.json(
      {
        media: {
          ...uploadResult.record,
          url: signMediaUrl(uploadResult.record.id, userId),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}

function guessExtension(mime: string): string {
  if (mime.includes("jpeg")) return ".jpg";
  if (mime.includes("png")) return ".png";
  if (mime.includes("webp")) return ".webp";
  if (mime.includes("webm")) return ".webm";
  if (mime.includes("mp4")) return ".mp4";
  if (mime.includes("mpeg")) return ".mp3";
  if (mime.includes("wav")) return ".wav";
  if (mime.includes("pdf")) return ".pdf";
  return ".bin";
}
