import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  buildCapsuleView,
  isUserCapsuleMember,
  mutateDb,
} from "@/lib/backend/local-store";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const result = await mutateDb((db) => {
    const capsule = db.capsules.find((c) => c.id === id);
    if (!capsule) return { error: "Capsule not found", status: 404 as const };
    if (!isUserCapsuleMember(db, capsule, userId)) {
      return { error: "Forbidden", status: 403 as const };
    }

    const unlockMs = Date.parse(capsule.unlockAt);
    if (!Number.isNaN(unlockMs) && Date.now() < unlockMs) {
      return {
        error: "This capsule is still sealed until its scheduled reveal date.",
        status: 403 as const,
      };
    }

    if (capsule.status === "draft") {
      return {
        error: "Seal this draft before opening it as a keepsake.",
        status: 400 as const,
      };
    }

    if (capsule.status === "sealed") {
      const nowIso = new Date().toISOString();
      capsule.status = "opened";
      capsule.openedAt = nowIso;
      capsule.updatedAt = nowIso;
    }

    return { view: buildCapsuleView(db, capsule, userId) };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ capsule: result.view });
}
