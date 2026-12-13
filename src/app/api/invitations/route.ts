import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readDb } from "@/lib/backend/local-store";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    return NextResponse.json({ invitations: [] });
  }

  const now = Date.now();
  const pending = db.invitations
    .filter(
      (inv) =>
        !inv.revokedAt &&
        !inv.acceptedAt &&
        Date.parse(inv.expiresAt) > now &&
        inv.invitedEmail === user.email
    )
    .map((inv) => {
      const capsule = db.capsules.find((c) => c.id === inv.capsuleId);
      const owner = db.users.find((u) => u.id === inv.createdBy);
      return {
        ...inv,
        capsuleTitle: capsule?.title ?? "Shared Capsule",
        unlockAt: capsule?.unlockAt ?? null,
        ownerName: owner?.displayName ?? "Someone",
      };
    });

  return NextResponse.json({ invitations: pending });
}
