import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import { mutateDb } from "@/lib/backend/local-store";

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
  const body = (await req.json().catch(() => ({}))) as {
    invitedEmail?: string;
    expiresInDays?: number;
    permission?: "contribute_private" | "contribute_shared";
  };

  const expiresInDays = Math.max(1, Math.min(90, Number(body.expiresInDays) || 14));
  const invitedEmail = body.invitedEmail?.trim().toLowerCase() || null;

  const result = await mutateDb((db) => {
    const capsule = db.capsules.find((c) => c.id === id);
    if (!capsule) return { error: "Capsule not found", status: 404 as const };
    if (capsule.ownerId !== userId) {
      return {
        error: "Only the capsule owner can invite collaborators.",
        status: 403 as const,
      };
    }
    if (capsule.status === "opened") {
      return {
        error: "Cannot invite contributors to an already opened capsule.",
        status: 400 as const,
      };
    }

    capsule.isCollaborative = true;
    const nowIso = new Date().toISOString();
    const token = crypto.randomBytes(18).toString("base64url");
    const invitation = {
      id: crypto.randomUUID(),
      capsuleId: id,
      token,
      invitedEmail,
      createdBy: userId,
      permission:
        body.permission === "contribute_shared"
          ? ("contribute_shared" as const)
          : ("contribute_private" as const),
      expiresAt: new Date(
        Date.now() + expiresInDays * 86_400_000
      ).toISOString(),
      acceptedBy: null,
      acceptedAt: null,
      revokedAt: null,
      createdAt: nowIso,
    };
    db.invitations.push(invitation);

    // If invitedEmail belongs to a registered user, notify them immediately
    if (invitedEmail) {
      const targetUser = db.users.find((u) => u.email === invitedEmail);
      const owner = db.users.find((u) => u.id === userId);
      if (targetUser && targetUser.id !== userId) {
        if (targetUser.notificationPrefs?.invitationAlerts !== false) {
          db.notifications.unshift({
            id: crypto.randomUUID(),
            userId: targetUser.id,
            type: "invite_received",
            title: `${owner?.displayName ?? "Someone"} invited you to a shared capsule`,
            body: `"${capsule.title}" — add your own private envelope before it opens.`,
            href: `/invite/${token}`,
            readAt: null,
            createdAt: nowIso,
          });
        }
      }
    }

    return { invitation };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ invitation: result.invitation }, { status: 201 });
}
