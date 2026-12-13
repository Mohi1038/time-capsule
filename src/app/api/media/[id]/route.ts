import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  isUserCapsuleMember,
  mutateDb,
  readDb,
} from "@/lib/backend/local-store";
import { verifyMediaSignature } from "@/lib/backend/media-signer";
import { deleteVaultFile, readVaultFile } from "@/lib/backend/vault";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const sessionUserId = await getSessionUserId();
  if (!sessionUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const uid = req.nextUrl.searchParams.get("uid") ?? "";
  const exp = req.nextUrl.searchParams.get("exp");
  const sig = req.nextUrl.searchParams.get("sig");

  if (uid !== sessionUserId || !verifyMediaSignature(id, uid, exp, sig)) {
    return NextResponse.json(
      { error: "Invalid or expired media signature." },
      { status: 403 }
    );
  }

  const db = await readDb();
  const item = db.media.find((m) => m.id === id);
  if (!item || !item.storagePath) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  // Permission check: enforce sealed lock even on uploader once contribution is sealed
  let allowed = false;
  if (item.capsuleId) {
    const capsule = db.capsules.find((c) => c.id === item.capsuleId);
    if (capsule && isUserCapsuleMember(db, capsule, sessionUserId)) {
      const unlockMs = Date.parse(capsule.unlockAt);
      const isUnlockable = Number.isNaN(unlockMs) ? true : Date.now() >= unlockMs;
      const contrib = item.contributionId
        ? db.contributions.find((c) => c.id === item.contributionId)
        : null;
      const isOwnUnsealed =
        item.ownerId === sessionUserId && (!contrib || contrib.sealedAt === null);

      allowed =
        item.isCover ||
        capsule.status !== "sealed" ||
        isUnlockable ||
        isOwnUnsealed ||
        (capsule.visibilityMode === "shared_open" && item.ownerId === sessionUserId);
    }
  } else if (item.ownerId === sessionUserId) {
    allowed = true;
  } else if (item.kind === "avatar") {
    allowed = db.capsules.some(
      (c) =>
        isUserCapsuleMember(db, c, sessionUserId) &&
        isUserCapsuleMember(db, c, item.ownerId)
    );
  }

  if (!allowed) {
    return NextResponse.json(
      { error: "This media is sealed until the reveal date." },
      { status: 403 }
    );
  }

  const owner = db.users.find((u) => u.id === item.ownerId);
  const buf = await readVaultFile(
    item.storagePath,
    owner?.pqKeys ? { ownerId: item.ownerId, userKeys: owner.pqKeys } : undefined
  );
  if (!buf) {
    return NextResponse.json({ error: "Media file missing" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": item.mimeType || "application/octet-stream",
      "Content-Length": String(buf.byteLength),
      "Cache-Control": "private, max-age=300",
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const sessionUserId = await getSessionUserId();
  if (!sessionUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const result = await mutateDb(async (db) => {
    const item = db.media.find((m) => m.id === id);
    if (!item) return { error: "Media not found", status: 404 as const };
    if (item.ownerId !== sessionUserId) {
      return { error: "Forbidden", status: 403 as const };
    }
    await deleteVaultFile(item.storagePath);
    db.media = db.media.filter((m) => m.id !== id);
    return { ok: true };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
