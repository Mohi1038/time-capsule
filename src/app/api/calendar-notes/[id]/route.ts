import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import { mutateDb } from "@/lib/backend/local-store";

export async function DELETE(
  _req: NextRequest,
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
  const deleted = await mutateDb((db) => {
    const found = db.calendarNotes.find(
      (n) => n.id === id && n.ownerId === userId
    );
    if (!found) return false;
    db.calendarNotes = db.calendarNotes.filter((n) => n.id !== id);
    return true;
  });

  if (!deleted) {
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
