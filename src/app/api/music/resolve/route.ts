import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import type { MusicProvider } from "@/lib/types";

export interface ResolvedTrack {
  title: string;
  artist: string;
  url: string;
  artworkUrl?: string;
  previewUrl?: string;
  provider: MusicProvider;
}

function isSafeExternalUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "::1" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function detectProvider(url: URL): MusicProvider {
  const host = url.hostname.toLowerCase();
  if (host.includes("spotify")) return "spotify";
  if (host.includes("music.apple.com") || host.includes("itunes.apple.com")) {
    return "apple";
  }
  if (host.includes("youtube.com") || host.includes("youtu.be")) {
    return "youtube";
  }
  if (host.includes("soundcloud.com")) return "soundcloud";
  return "other";
}

async function fetchJsonSafe<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface ItunesResult {
  trackName?: string;
  collectionName?: string;
  artistName?: string;
  trackViewUrl?: string;
  collectionViewUrl?: string;
  artworkUrl100?: string;
  previewUrl?: string;
}

async function searchItunes(
  term: string,
  limit = 6
): Promise<ResolvedTrack[]> {
  const data = await fetchJsonSafe<{ results?: ItunesResult[] }>(
    `https://itunes.apple.com/search?term=${encodeURIComponent(
      term
    )}&media=music&entity=song&limit=${limit}`
  );
  return (data?.results ?? [])
    .filter((r) => r.trackName)
    .map((r) => ({
      title: r.trackName ?? "",
      artist: r.artistName ?? "",
      url: r.trackViewUrl ?? r.collectionViewUrl ?? "",
      artworkUrl: r.artworkUrl100
        ? r.artworkUrl100.replace("100x100bb", "400x400bb")
        : undefined,
      previewUrl: r.previewUrl,
      provider: "apple" as const,
    }));
}

function extractMetaTag(html: string, property: string): string | undefined {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    "i"
  );
  const match = html.match(re1) || html.match(re2);
  return match?.[1]?.trim();
}

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json({ mode: "empty", results: [] });
  }

  const looksLikeUrl =
    /^https?:\/\//i.test(q) ||
    /^(open\.spotify\.com|music\.apple\.com|youtu\.be|youtube\.com|music\.youtube\.com|soundcloud\.com)\//i.test(
      q
    );

  if (!looksLikeUrl) {
    const results = await searchItunes(q, 6);
    return NextResponse.json({ mode: "search", results });
  }

  const normalizedUrl = /^https?:\/\//i.test(q) ? q : `https://${q}`;
  const parsed = isSafeExternalUrl(normalizedUrl);
  if (!parsed) {
    return NextResponse.json(
      { error: "invalid or disallowed url" },
      { status: 400 }
    );
  }

  const provider = detectProvider(parsed);

  // 1. Spotify oEmbed + optional page og:description artist lookup
  if (provider === "spotify") {
    const oembed = await fetchJsonSafe<{
      title?: string;
      thumbnail_url?: string;
    }>(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(
        parsed.toString()
      )}`
    );

    let title = oembed?.title ?? "";
    let artist = "";
    const artworkUrl = oembed?.thumbnail_url;
    let previewUrl: string | undefined;

    try {
      const pageRes = await fetch(parsed.toString(), {
        signal: AbortSignal.timeout(4000),
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      if (pageRes.ok) {
        const html = await pageRes.text();
        const ogTitle = extractMetaTag(html, "og:title");
        const ogDesc = extractMetaTag(html, "og:description");
        if (!title && ogTitle) title = ogTitle;
        if (ogDesc) {
          // Spotify og:description is typically "Artist · Song · Year"
          const firstPart = ogDesc.split("·")[0]?.trim();
          if (firstPart && !firstPart.toLowerCase().includes("listen to")) {
            artist = firstPart;
          }
        }
      }
    } catch {
      // optional enrichment
    }

    if (title) {
      const matches = await searchItunes(`${title} ${artist}`.trim(), 1);
      if (matches[0]) {
        if (!artist) artist = matches[0].artist;
        previewUrl = matches[0].previewUrl;
      }
    }

    return NextResponse.json({
      mode: "resolved",
      track: {
        title: title || "spotify track",
        artist,
        url: parsed.toString(),
        artworkUrl,
        previewUrl,
        provider: "spotify",
      } satisfies ResolvedTrack,
    });
  }

  // 2. Apple Music lookup by track/album ID
  if (provider === "apple") {
    const trackIdParam = parsed.searchParams.get("i");
    const pathIdMatch = parsed.pathname.match(/\/(\d+)(?:$|\?)/);
    const lookupId = trackIdParam || pathIdMatch?.[1];
    if (lookupId) {
      const data = await fetchJsonSafe<{ results?: ItunesResult[] }>(
        `https://itunes.apple.com/lookup?id=${encodeURIComponent(lookupId)}`
      );
      const item =
        data?.results?.find((r) => r.trackName) ?? data?.results?.[0];
      if (item) {
        return NextResponse.json({
          mode: "resolved",
          track: {
            title: item.trackName ?? item.collectionName ?? "apple music",
            artist: item.artistName ?? "",
            url: parsed.toString(),
            artworkUrl: item.artworkUrl100
              ? item.artworkUrl100.replace("100x100bb", "400x400bb")
              : undefined,
            previewUrl: item.previewUrl,
            provider: "apple",
          } satisfies ResolvedTrack,
        });
      }
    }
  }

  // 3. YouTube / YouTube Music oEmbed
  if (provider === "youtube") {
    const yt = await fetchJsonSafe<{
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    }>(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        parsed.toString()
      )}&format=json`
    );
    if (yt?.title) {
      return NextResponse.json({
        mode: "resolved",
        track: {
          title: yt.title,
          artist: (yt.author_name ?? "").replace(/\s*-\s*Topic$/i, ""),
          url: parsed.toString(),
          artworkUrl: yt.thumbnail_url,
          provider: "youtube",
        } satisfies ResolvedTrack,
      });
    }
  }

  // 4. SoundCloud oEmbed
  if (provider === "soundcloud") {
    const sc = await fetchJsonSafe<{
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    }>(
      `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(
        parsed.toString()
      )}`
    );
    if (sc?.title) {
      return NextResponse.json({
        mode: "resolved",
        track: {
          title: sc.title,
          artist: sc.author_name ?? "",
          url: parsed.toString(),
          artworkUrl: sc.thumbnail_url,
          provider: "soundcloud",
        } satisfies ResolvedTrack,
      });
    }
  }

  // 5. Generic safe OpenGraph fallback
  try {
    const pageRes = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(4000),
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (pageRes.ok) {
      const html = await pageRes.text();
      const ogTitle =
        extractMetaTag(html, "og:title") ??
        html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim() ??
        parsed.hostname;
      const ogImage = extractMetaTag(html, "og:image");
      return NextResponse.json({
        mode: "resolved",
        track: {
          title: ogTitle,
          artist: "",
          url: parsed.toString(),
          artworkUrl: ogImage,
          provider,
        } satisfies ResolvedTrack,
      });
    }
  } catch {
    // ignore fetch error
  }

  return NextResponse.json({
    mode: "resolved",
    track: {
      title: parsed.hostname,
      artist: "",
      url: parsed.toString(),
      provider,
    } satisfies ResolvedTrack,
  });
}
