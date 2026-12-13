import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  buildCapsuleView,
  hydrateCalendarNotes,
  isUserCapsuleMember,
  readDb,
} from "@/lib/backend/local-store";
import { toLocalDateKey } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const yearParam = Number(req.nextUrl.searchParams.get("year")) || new Date().getFullYear();
  const monthParamRaw = req.nextUrl.searchParams.get("month");
  const monthParam = monthParamRaw ? Number(monthParamRaw) : null; // 1..12

  const db = await readDb();
  const userCapsules = db.capsules
    .filter((c) => isUserCapsuleMember(db, c, userId))
    .map((c) => buildCapsuleView(db, c, userId));

  const userMilestones = db.milestones.filter((m) => m.ownerId === userId);
  const userNotes = hydrateCalendarNotes(
    db,
    db.calendarNotes.filter((n) => n.ownerId === userId),
    userId
  );

  // Expand recurring milestones into requested year
  const expandedMilestones = userMilestones.flatMap((m) => {
    const [mYearStr, mMonthStr, mDayStr] = m.date.split("-");
    const mYear = Number(mYearStr);
    if (m.recurringYearly) {
      const projected = `${yearParam}-${mMonthStr}-${mDayStr}`;
      return [{ ...m, displayDate: projected, originalYear: mYear }];
    }
    if (mYear === yearParam) {
      return [{ ...m, displayDate: m.date, originalYear: mYear }];
    }
    return [];
  });

  // Filter by month if provided
  const matchesScope = (dateKey: string) => {
    const [yStr, mStr] = dateKey.split("-");
    if (Number(yStr) !== yearParam) return false;
    if (monthParam && Number(mStr) !== monthParam) return false;
    return true;
  };

  const unlocks = userCapsules
    .filter((v) => v.capsule.status !== "draft")
    .map((v) => ({
      date: toLocalDateKey(v.capsule.unlockAt),
      capsule: v.capsule,
      coverUrl: v.coverUrl,
      isLocked: v.isLocked,
      isUnlockable: v.isUnlockable,
      ownerName: v.ownerName,
    }))
    .filter((item) => matchesScope(item.date));

  const creations = userCapsules
    .map((v) => ({
      date: toLocalDateKey(v.capsule.createdAt),
      capsule: v.capsule,
      coverUrl: v.coverUrl,
    }))
    .filter((item) => matchesScope(item.date));

  const milestones = expandedMilestones.filter((m) =>
    matchesScope(m.displayDate)
  );

  const notes = userNotes.filter((n) => matchesScope(n.date));

  // "On this day" memories across ALL past years matching MM-DD (when month is selected or for today)
  const todayMmDd = toLocalDateKey(new Date()).slice(5);
  const onThisDayNotes = userNotes.filter((n) => {
    const [yStr, mStr, dStr] = n.date.split("-");
    const isEarlierYear = Number(yStr) < new Date().getFullYear();
    if (!isEarlierYear) return false;
    if (monthParam) {
      return Number(mStr) === monthParam;
    }
    return `${mStr}-${dStr}` === todayMmDd;
  });

  const onThisDayCapsules = userCapsules.filter((v) => {
    const createdKey = toLocalDateKey(v.capsule.createdAt);
    const [yStr, mStr, dStr] = createdKey.split("-");
    const isEarlierYear = Number(yStr) < new Date().getFullYear();
    if (!isEarlierYear) return false;
    if (monthParam) return Number(mStr) === monthParam;
    return `${mStr}-${dStr}` === todayMmDd;
  });

  return NextResponse.json({
    year: yearParam,
    month: monthParam,
    unlocks,
    creations,
    milestones,
    notes,
    onThisDayNotes,
    onThisDayCapsules,
  });
}
