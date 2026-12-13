"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn, formatDurationSeconds } from "@/lib/utils";

interface EditorialAudioPlayerProps {
  src: string;
  label?: string;
  caption?: string;
  className?: string;
}

export function EditorialAudioPlayer({
  src,
  label = "voicemail",
  caption,
  className,
}: EditorialAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onTime = () => setCurrentTime(el.currentTime || 0);
    const onMeta = () => setDuration(el.duration || 0);
    const onEnd = () => setPlaying(false);

    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("ended", onEnd);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("ended", onEnd);
    };
  }, [src]);

  const toggle = async () => {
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

  const progress =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className={cn(
        "py-3 px-4 rounded-xl bg-[var(--tc-elevated)] hairline tc-lower",
        className
      )}
    >
      <audio ref={audioRef} src={src} preload="metadata" />
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? `pause ${label}` : `play ${label}`}
          className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-85 transition-opacity shrink-0 cursor-pointer"
        >
          {playing ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3.5 h-3.5 ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[var(--tc-ink)] truncate">{label}</span>
            <span className="text-[11px] tabular-nums text-[var(--tc-muted)] shrink-0">
              {formatDurationSeconds(currentTime)}
              {duration > 0 ? ` / ${formatDurationSeconds(duration)}` : ""}
            </span>
          </div>

          <input
            type="range"
            aria-label="audio progress"
            min={0}
            max={duration || 100}
            step={0.1}
            value={currentTime}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (audioRef.current) audioRef.current.currentTime = val;
              setCurrentTime(val);
            }}
            className="w-full h-1 cursor-pointer accent-[var(--tc-accent)]"
            style={{
              background: `linear-gradient(to right, var(--tc-ink) ${progress}%, var(--tc-hairline-strong) ${progress}%)`,
            }}
          />
        </div>
      </div>

      {caption && (
        <p className="mt-1.5 text-xs text-[var(--tc-muted)]">{caption}</p>
      )}
    </div>
  );
}
