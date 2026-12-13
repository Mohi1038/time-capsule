import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import { mutateDb } from "@/lib/backend/local-store";
import {
  clearDemoWorldForUser,
  seedDemoWorldForUser,
} from "@/lib/backend/demo-seed";

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: "seed" | "clear";
  };
  const action = body.action === "clear" ? "clear" : "seed";

  const ok = await mutateDb((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return false;
    if (action === "clear") {
      clearDemoWorldForUser(db, userId);
    } else {
      seedDemoWorldForUser(db, userId, user.displayName);
    }
    return true;
  });

  if (!ok) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, action });
}
