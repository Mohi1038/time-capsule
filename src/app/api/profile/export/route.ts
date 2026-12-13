import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import {
  buildCapsuleView,
  isUserCapsuleMember,
  readDb,
  sanitizeUserProfile,
} from "@/lib/backend/local-store";
import { pqSignBytes } from "@/lib/crypto/post-quantum";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isDemoUserId(userId)) {
    return NextResponse.json({ error: SAMPLE_READ_ONLY_ERROR }, { status: 403 });
  }

  const db = await readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const capsules = db.capsules
    .filter((c) => isUserCapsuleMember(db, c, userId))
    .map((c) => buildCapsuleView(db, c, userId));

  const milestones = db.milestones.filter((m) => m.ownerId === userId);
  const calendarNotes = db.calendarNotes.filter((n) => n.ownerId === userId);

  const exportData = {
    exportedAt: new Date().toISOString(),
    note: "Locked future capsules omit sealed contents until their unlock date.",
    profile: sanitizeUserProfile(user, userId),
    capsules,
    milestones,
    calendarNotes,
  };

  const canonicalBytes = Buffer.from(JSON.stringify(exportData), "utf8");
  const postQuantumSignature = pqSignBytes(canonicalBytes);

  const exportPayload = {
    ...exportData,
    postQuantumSignature,
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="time-capsule-archive-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
    },
  });
}
