import { getSessionUserId } from "./session";
import { readDb, sanitizeUserProfile } from "@/lib/backend/local-store";
import type { UserProfile } from "@/lib/types";

export interface InitialAuthState {
  user: UserProfile | null;
  unreadCount: number;
  hasDemoItems: boolean;
}

export async function getInitialAuthState(): Promise<InitialAuthState> {
  try {
    const userId = await getSessionUserId();
    if (!userId) {
      return { user: null, unreadCount: 0, hasDemoItems: false };
    }
    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      return { user: null, unreadCount: 0, hasDemoItems: false };
    }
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
  } catch {
    return { user: null, unreadCount: 0, hasDemoItems: false };
  }
}
