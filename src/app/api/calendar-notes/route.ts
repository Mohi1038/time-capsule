import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDemoUserId, SAMPLE_READ_ONLY_ERROR } from "@/lib/demo";
import {
  hydrateCalendarNotes,
  mutateDb,
  readDb,
} from "@/lib/backend/local-store";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await readDb();
  const notes = hydrateCalendarNotes(
    db,
    db.calendarNotes.filter((n) => n.ownerId === userId),
    userId
  );
  return NextResponse.json({ notes });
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
      date?: string;
      body?: string;
      mood?: string;
      songTitle?: string;
      songArtist?: string;
      audioMediaId?: string | null;
    };

    const date = (body.date ?? "").trim();
    const noteBody = (body.body ?? "").trim();
    const audioMediaId = body.audioMediaId ?? null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (!noteBody && !audioMediaId)) {
      return NextResponse.json(
        { error: "valid date and either a note or voicemail are required." },
        { status: 400 }
      );
    }

    const note = await mutateDb((db) => {
      const verifiedAudioId =
        audioMediaId &&
        db.media.some((m) => m.id === audioMediaId && m.ownerId === userId)
          ? audioMediaId
          : null;

      const item = {
        id: crypto.randomUUID(),
        ownerId: userId,
        date,
        body: noteBody.slice(0, 600),
        mood: (body.mood ?? "").trim().slice(0, 60),
        songTitle: (body.songTitle ?? "").trim().slice(0, 100),
        songArtist: (body.songArtist ?? "").trim().slice(0, 100),
        audioMediaId: verifiedAudioId,
        createdAt: new Date().toISOString(),
      };
      db.calendarNotes.push(item);
      return hydrateCalendarNotes(db, [item], userId)[0];
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
