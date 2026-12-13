"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { MusicProvider } from "@/lib/types";
import { ProviderLogo, providerLabel } from "./song-card";

export interface PickedTrack {
  title: string;
  artist: string;
  url: string;
  artworkUrl?: string;
  previewUrl?: string;
  provider: MusicProvider;
}

interface SongPickerProps {
  onSelect: (track: PickedTrack) => void;
  onCancel?: () => void;
}

export function SongPicker({ onSelect, onCancel }: SongPickerProps) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<PickedTrack[]>([]);
  const [error, setError] = useState<string | null>(null);

  const resolveInput = async (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/music/resolve?q=${encodeURIComponent(trimmed)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        mode?: "resolved" | "search";
        track?: PickedTrack;
        results?: PickedTrack[];
        error?: string;
      };
      if (!res.ok) {
        setError((data.error ?? "could not find that track.").toLowerCase());
        return;
      }
      if (data.mode === "resolved" && data.track) {
        onSelect(data.track);
        return;
      }
      setResults(data.results ?? []);
    } catch {
      setError("could not reach music search.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const isUrl =
      /^https?:\/\//i.test(trimmed) ||
      /^(open\.spotify\.com|music\.apple\.com|youtu\.be|youtube\.com|music\.youtube\.com|soundcloud\.com)\//i.test(
        trimmed
      );
    const delay = isUrl ? 120 : 350;
    const timer = setTimeout(() => {
      void resolveInput(trimmed);
    }, delay);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <div className="p-4 rounded-2xl bg-[var(--tc-elevated)] hairline space-y-3 tc-lower">
      <div className="flex items-center gap-3">
        {loading ? (
          <Loader2 className="w-4 h-4 text-[var(--tc-muted)] animate-spin shrink-0" />
        ) : (
          <Search className="w-4 h-4 text-[var(--tc-muted)] shrink-0" />
        )}
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            if (!val.trim()) setResults([]);
          }}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (pasted && /^https?:\/\//i.test(pasted.trim())) {
              setQuery(pasted.trim());
            }
          }}
          placeholder="paste a spotify, apple music, youtube link — or search a song..."
          className="flex-1 bg-transparent text-sm text-[var(--tc-ink)] placeholder:text-[var(--tc-muted)]/60 focus:outline-none"
        />
        {onCancel && (
          <button
            type="button"
            aria-label="cancel song"
            onClick={onCancel}
            className="text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Supported apps strip */}
      {!query.trim() && (
        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[var(--tc-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ProviderLogo provider="spotify" className="w-3.5 h-3.5" />
            spotify
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ProviderLogo provider="apple" className="w-3.5 h-3.5" />
            apple music
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ProviderLogo provider="youtube" className="w-3.5 h-3.5" />
            youtube
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ProviderLogo provider="soundcloud" className="w-3.5 h-3.5" />
            soundcloud
          </span>
        </div>
      )}

      {error && <p className="text-xs text-[#d9776c]">{error}</p>}

      {results.length > 0 && (
        <div className="divide-y divide-[var(--tc-hairline)] max-h-64 overflow-y-auto pt-1">
          {results.map((track, idx) => (
            <button
              key={`${track.url}-${idx}`}
              type="button"
              onClick={() => onSelect(track)}
              className="w-full py-2.5 px-2 rounded-lg flex items-center gap-3 text-left hover:bg-[var(--tc-surface)] transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded overflow-hidden bg-[var(--tc-surface)] shrink-0 flex items-center justify-center">
                {track.artworkUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={track.artworkUrl}
                    alt={track.title}
                    className="w-full h-full object-cover editorial-photo"
                  />
                ) : (
                  <ProviderLogo provider={track.provider} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-serif text-base truncate text-[var(--tc-ink)]">
                  {track.title}
                </p>
                <p className="text-xs text-[var(--tc-muted)] truncate">
                  {track.artist}
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--tc-muted)] shrink-0">
                <ProviderLogo provider={track.provider} className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {providerLabel(track.provider)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
