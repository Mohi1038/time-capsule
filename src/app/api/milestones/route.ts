import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import { isUserCapsuleMember, mutateDb, readDb } from "@/lib/backend/local-store";
import type { MilestoneType } from "@/lib/types";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await readDb();
  const milestones = db.milestones.filter((m) => m.ownerId === userId);
  return NextResponse.json({ milestones });
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      title?: string;
      date?: string;
      type?: Exclude<MilestoneType, "none">;
      recurringYearly?: boolean;
      note?: string;
      linkedCapsuleId?: string | null;
    };

    const title = (body.title ?? "").trim();
    const date = (body.date ?? "").trim();
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "Title and valid YYYY-MM-DD date are required." },
        { status: 400 }
      );
    }

    const milestone = await mutateDb((db) => {
      const linkedCap =
        body.linkedCapsuleId &&
        db.capsules.find((c) => c.id === body.linkedCapsuleId);
      const validLinkedCapsuleId =
        linkedCap && isUserCapsuleMember(db, linkedCap, userId)
          ? linkedCap.id
          : null;

      const item = {
        id: crypto.randomUUID(),
        ownerId: userId,
        title: title.slice(0, 120),
        date,
        type: body.type ?? ("custom" as const),
        recurringYearly: Boolean(body.recurringYearly),
        note: (body.note ?? "").trim().slice(0, 280),
        linkedCapsuleId: validLinkedCapsuleId,
        createdAt: new Date().toISOString(),
      };
      db.milestones.push(item);
      return item;
    });

    return NextResponse.json({ milestone }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
