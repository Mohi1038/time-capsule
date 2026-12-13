import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  mutateDb,
  syncAutoNotificationsForUser,
} from "@/lib/backend/local-store";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const notifications = await mutateDb((db) => {
    syncAutoNotificationsForUser(db, userId);
    return db.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 40);
  });

  return NextResponse.json({ notifications });
}

export async function PATCH(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    markAll?: boolean;
  };

  await mutateDb((db) => {
    const nowIso = new Date().toISOString();
    for (const n of db.notifications) {
      if (n.userId !== userId) continue;
      if (body.markAll || (body.id && n.id === body.id)) {
        if (!n.readAt) n.readAt = nowIso;
      }
    }
  });

  return NextResponse.json({ ok: true });
}
