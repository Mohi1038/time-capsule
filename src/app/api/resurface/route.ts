import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  isUserCapsuleMember,
  readDb,
  resolveMediaUrl,
} from "@/lib/backend/local-store";
import type { ResurfacedMemory } from "@/lib/types";

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const excludeId = req.nextUrl.searchParams.get("exclude") ?? "";
  const db = await readDb();

  const pool: ResurfacedMemory[] = [];

  const openedCapsules = db.capsules.filter(
    (c) => c.status === "opened" && isUserCapsuleMember(db, c, userId)
  );

  for (const c of openedCapsules) {
    const contribs = db.contributions.filter((x) => x.capsuleId === c.id);
    const media = db.media.filter((m) => m.capsuleId === c.id);

    for (const m of media) {
      const url = resolveMediaUrl(m, userId);
      if (!url) continue;
      if (m.kind === "photo") {
        pool.push({
          kind: "photo",
          id: `media:${m.id}`,
          capsuleId: c.id,
          capsuleTitle: c.title,
          date: c.sealedAt ?? c.createdAt,
          excerpt: m.caption || c.openingMessage,
          mediaUrl: url,
          caption: m.caption,
        });
      } else if (m.kind === "audio") {
        pool.push({
          kind: "audio",
          id: `media:${m.id}`,
          capsuleId: c.id,
          capsuleTitle: c.title,
          date: c.sealedAt ?? c.createdAt,
          excerpt: m.caption || "A voice fragment preserved in this capsule.",
          mediaUrl: url,
          caption: m.caption,
        });
      }
    }

    for (const contrib of contribs) {
      if (contrib.letterBody.trim()) {
        pool.push({
          kind: "letter",
          id: `letter:${contrib.id}`,
          capsuleId: c.id,
          capsuleTitle: c.title,
          date: c.sealedAt ?? c.createdAt,
          excerpt:
            contrib.letterBody.slice(0, 260) +
            (contrib.letterBody.length > 260 ? "…" : ""),
          authorName: contrib.authorName,
        });
      }
      if (contrib.music?.title) {
        pool.push({
          kind: "music",
          id: `music:${contrib.id}`,
          capsuleId: c.id,
          capsuleTitle: c.title,
          date: c.sealedAt ?? c.createdAt,
          excerpt:
            contrib.music.note ||
            `Listening to ${contrib.music.title} by ${contrib.music.artist}.`,
          music: contrib.music,
          authorName: contrib.authorName,
        });
      }
    }
  }

  for (const note of db.calendarNotes.filter((n) => n.ownerId === userId)) {
    pool.push({
      kind: "note",
      id: `note:${note.id}`,
      capsuleTitle: note.mood ? `Field Note · ${note.mood}` : "Almanac Note",
      date: note.date,
      excerpt: note.body,
      music: note.songTitle
        ? {
            title: note.songTitle,
            artist: note.songArtist,
            url: "",
            note: "",
            provider: "other",
          }
        : null,
    });
  }

  if (pool.length === 0) {
    return NextResponse.json({ memory: null });
  }

  const filtered =
    pool.length > 1 ? pool.filter((item) => item.id !== excludeId) : pool;
  const chosen = filtered[Math.floor(Math.random() * filtered.length)];

  return NextResponse.json({ memory: chosen, poolSize: pool.length });
}
