import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  mutateDb,
  sanitizeUserProfile,
  syncAutoNotificationsForUser,
} from "@/lib/backend/local-store";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ user: null, unreadCount: 0 });
  }

  const data = await mutateDb((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { user: null, unreadCount: 0 };
    syncAutoNotificationsForUser(db, userId);
    const unreadCount = db.notifications.filter(
      (n) => n.userId === userId && n.readAt === null
    ).length;
    const hasDemoItems =
      db.capsules.some((c) => c.ownerId === userId && c.isDemo) ||
      db.milestones.some((m) => m.ownerId === userId && m.isDemo);
    return {
      user: sanitizeUserProfile(user, userId),
      unreadCount,
      hasDemoItems,
    };
  });

  return NextResponse.json(data);
}
