import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import { mutateDb } from "@/lib/backend/local-store";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; contributorId: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  const { id, contributorId } = await context.params;
  const result = await mutateDb((db) => {
    const capsule = db.capsules.find((c) => c.id === id);
    if (!capsule) return { error: "Capsule not found", status: 404 as const };
    if (capsule.ownerId !== userId) {
      return { error: "Only the owner can remove participants.", status: 403 as const };
    }
    const target = db.contributors.find(
      (c) => c.id === contributorId && c.capsuleId === id
    );
    if (!target) {
      return { error: "Contributor not found", status: 404 as const };
    }
    if (target.role === "owner") {
      return { error: "Cannot remove the capsule owner.", status: 400 as const };
    }
    db.contributors = db.contributors.filter((c) => c.id !== contributorId);
    return { ok: true };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
