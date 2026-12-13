import { NextRequest, NextResponse } from "next/server";
import { readDb } from "@/lib/backend/local-store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const db = await readDb();
  const inv = db.invitations.find((i) => i.token === token);
  if (!inv || inv.revokedAt) {
    return NextResponse.json(
      { error: "Invitation not found or revoked." },
      { status: 404 }
    );
  }

  const capsule = db.capsules.find((c) => c.id === inv.capsuleId);
  if (!capsule) {
    return NextResponse.json({ error: "Capsule not found." }, { status: 404 });
  }
  const owner = db.users.find((u) => u.id === inv.createdBy);
  const expired = Date.now() > Date.parse(inv.expiresAt);

  return NextResponse.json({
    invitation: {
      id: inv.id,
      token: inv.token,
      permission: inv.permission,
      expiresAt: inv.expiresAt,
      expired,
      accepted: Boolean(inv.acceptedAt),
      capsuleId: capsule.id,
      capsuleTitle: capsule.title,
      openingMessage: capsule.openingMessage,
      unlockAt: capsule.unlockAt,
      visibilityMode: capsule.visibilityMode,
      ownerName: owner?.displayName ?? "Someone",
    },
  });
}
