import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { mutateDb } from "@/lib/backend/local-store";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const { token } = await context.params;

  const result = await mutateDb((db) => {
    const inv = db.invitations.find((i) => i.token === token);
    if (!inv || inv.revokedAt) {
      return { error: "Invitation not found or revoked.", status: 404 as const };
    }
    if (Date.now() > Date.parse(inv.expiresAt)) {
      return { error: "This invitation link has expired.", status: 410 as const };
    }

    const capsule = db.capsules.find((c) => c.id === inv.capsuleId);
    if (!capsule) {
      return { error: "Capsule not found.", status: 404 as const };
    }

    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      return { error: "User not found.", status: 404 as const };
    }

    const alreadyMember = db.contributors.some(
      (c) => c.capsuleId === capsule.id && c.userId === userId
    );
    const nowIso = new Date().toISOString();

    if (!alreadyMember) {
      db.contributors.push({
        id: crypto.randomUUID(),
        capsuleId: capsule.id,
        userId,
        email: user.email,
        displayName: user.displayName,
        role: "contributor",
        status: "joined",
        joinedAt: nowIso,
      });
    }

    if (!inv.acceptedAt) {
      inv.acceptedBy = userId;
      inv.acceptedAt = nowIso;
    }

    if (capsule.ownerId !== userId) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        userId: capsule.ownerId,
        type: "collaborator_contributed",
        title: `${user.displayName} joined "${capsule.title}"`,
        body: "They can now add their individual envelope before the reveal date.",
        href: `/capsules/${capsule.id}`,
        readAt: null,
        createdAt: nowIso,
      });
    }

    return { capsuleId: capsule.id };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ capsuleId: result.capsuleId });
}
