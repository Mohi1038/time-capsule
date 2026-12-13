"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Music2, Pause, Play, X } from "lucide-react";
import type { MusicProvider } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ProviderLogo({
  provider,
  className,
}: {
  provider?: MusicProvider;
  className?: string;
}) {
  if (provider === "spotify") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-label="spotify"
        className={cn("w-4 h-4 shrink-0", className)}
      >
        <circle cx="12" cy="12" r="10.5" fill="#1DB954" />
        <path
          d="M7.5 9.6c3.2-.9 6.7-.7 9.6.8M8.2 12.6c2.6-.7 5.4-.5 7.8.7M8.8 15.4c2-.5 4.2-.3 6.1.6"
          fill="none"
          stroke="#111"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (provider === "apple") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-label="apple music"
        className={cn("w-4 h-4 shrink-0", className)}
      >
        <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="#FA243C" />
        <path
          d="M15.5 7.2l-5.5 1.1v6.9a1.8 1.8 0 1 1-1.3-1.7V7.4c0-.5.3-.9.8-1l5.9-1.2c.5-.1.9.3.9.8v7.6a1.8 1.8 0 1 1-1.3-1.7V7.2z"
          fill="#fff"
        />
      </svg>
    );
  }
  if (provider === "youtube") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-label="youtube"
        className={cn("w-4 h-4 shrink-0", className)}
      >
        <rect x="1.5" y="4.5" width="21" height="15" rx="4" fill="#FF0000" />
        <path d="M10 8.8l6 3.2-6 3.2V8.8z" fill="#fff" />
      </svg>
    );
  }
  if (provider === "soundcloud") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-label="soundcloud"
        className={cn("w-4 h-4 shrink-0", className)}
      >
        <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="#FF5500" />
        <path
          d="M6.5 15.5h9.2a2.3 2.3 0 0 0 .3-4.6 3.6 3.6 0 0 0-6.8-1 2.4 2.4 0 0 0-2.7 2.4c0 .2 0 .4.1.6a1.7 1.7 0 0 0-.1 2.6z"
          fill="#fff"
        />
      </svg>
    );
  }
  return <Music2 className={cn("w-4 h-4 text-[var(--tc-muted)] shrink-0", className)} />;
}

export function providerLabel(provider?: MusicProvider): string {
  switch (provider) {
    case "spotify":
      return "spotify";
    case "apple":
      return "apple music";
    case "youtube":
      return "youtube";
    case "soundcloud":
      return "soundcloud";
    default:
      return "song";
  }
}

interface SongCardProps {
  title: string;
  artist?: string;
  url?: string;
  artworkUrl?: string;
  previewUrl?: string;
  provider?: MusicProvider;
  note?: string;
  editableNote?: boolean;
  onNoteChange?: (val: string) => void;
  onRemove?: () => void;
  compact?: boolean;
}

export function SongCard({
  title,
  artist,
  url,
  artworkUrl,
  previewUrl,
  provider = "other",
  note,
  editableNote = false,
  onNoteChange,
  onRemove,
  compact = false,
}: SongCardProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onEnd = () => setPlaying(false);
    el.addEventListener("ended", onEnd);
    return () => el.removeEventListener("ended", onEnd);
  }, [previewUrl]);

  const togglePreview = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      await el.play().catch(() => {});
      setPlaying(true);
    }
  };

  return (
    <div
      className={cn(
        "rounded-xl bg-[var(--tc-elevated)] hairline tc-lower",
        compact ? "p-3" : "p-4 space-y-2.5"
      )}
    >
      {previewUrl && <audio ref={audioRef} src={previewUrl} preload="none" />}

      <div className="flex items-center gap-3.5">
        {/* Album artwork */}
        <div
          className={cn(
            "shrink-0 rounded-lg overflow-hidden bg-[var(--tc-surface)] flex items-center justify-center relative",
            compact ? "w-11 h-11" : "w-14 h-14"
          )}
        >
          {artworkUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={artworkUrl}
              alt={title}
              className="w-full h-full object-cover editorial-photo"
            />
          ) : (
            <ProviderLogo provider={provider} className="w-6 h-6" />
          )}
        </div>

        {/* Title, artist & provider badge */}
        <div className="flex-1 min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <ProviderLogo provider={provider} className="w-3.5 h-3.5" />
            <span className="text-[11px] text-[var(--tc-muted)]">
              {providerLabel(provider)}
            </span>
          </div>
          <p className="font-serif text-lg leading-tight truncate text-[var(--tc-ink)]">
            {title}
          </p>
          {artist && (
            <p className="text-xs text-[var(--tc-muted)] truncate">{artist}</p>
          )}
        </div>

        {/* Play preview / open link / remove */}
        <div className="flex items-center gap-2 shrink-0">
          {previewUrl && (
            <button
              type="button"
              onClick={togglePreview}
              aria-label={playing ? "pause preview" : "play preview"}
              className="w-8 h-8 rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] flex items-center justify-center hover:opacity-85 cursor-pointer"
            >
              {playing ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 ml-0.5" />
              )}
            </button>
          )}
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              aria-label={`open in ${providerLabel(provider)}`}
              className="p-1.5 text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label="remove song"
              className="p-1 text-[var(--tc-muted)] hover:text-[#d9776c] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {editableNote && onNoteChange ? (
        <input
          type="text"
          value={note ?? ""}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="add a line about why this song belongs here (optional)..."
          className="w-full bg-transparent pt-1.5 hairline-t text-xs text-[var(--tc-muted)] focus:outline-none placeholder:text-[var(--tc-muted)]/50"
        />
      ) : note ? (
        <p className="text-xs text-[var(--tc-muted)] pt-1.5 hairline-t">
          {note}
        </p>
      ) : null}
    </div>
  );
}
