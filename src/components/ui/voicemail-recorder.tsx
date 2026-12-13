"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, Square, Upload, X } from "lucide-react";
import { cn, formatDurationSeconds } from "@/lib/utils";

interface VoicemailRecorderProps {
  onRecorded: (file: File | Blob, filename?: string) => Promise<void> | void;
  onClose?: () => void;
  onRecordingChange?: (recording: boolean) => void;
  onAudioLevel?: (level: number) => void;
  busy?: boolean;
  className?: string;
}

export function VoicemailRecorder({
  onRecorded,
  onClose,
  onRecordingChange,
  onAudioLevel,
  busy = false,
  className,
}: VoicemailRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [localhostUrl, setLocalhostUrl] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      if (typeof window !== "undefined" && !window.isSecureContext) {
        const port = window.location.port || "3000";
        setLocalhostUrl(
          `http://localhost:${port}${window.location.pathname}${window.location.search}`
        );
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const start = async () => {
    setError(null);
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError("browsers require localhost or https for live mic.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("microphone unavailable here — try uploading an audio file.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      if (onAudioLevel) {
        try {
          const audioCtx = new AudioContext();
          const src = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(dataArr);
            const avg =
              dataArr.reduce((acc, v) => acc + v, 0) /
              Math.max(1, dataArr.length);
            onAudioLevel(Math.min(1, avg / 128));
            rafRef.current = requestAnimationFrame(tick);
          };
          tick();
        } catch {
          // optional meter
        }
      }

      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        if (timerRef.current) clearInterval(timerRef.current);
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        onAudioLevel?.(0);
        onRecordingChange?.(false);
        stream.getTracks().forEach((t) => t.stop());
        const mime = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        const ext = mime.includes("mp4") ? "m4a" : "webm";
        await onRecorded(blob, `voicemail.${ext}`);
      };

      recorder.start();
      recorderRef.current = recorder;
      setSeconds(0);
      setRecording(true);
      onRecordingChange?.(true);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError("microphone permission declined.");
    }
  };

  const stop = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div
      className={cn(
        "relative py-7 px-5 rounded-2xl bg-[var(--tc-elevated)]/70 hairline flex flex-col items-center justify-center gap-4 text-center tc-lower",
        className
      )}
    >
      {onClose && (
        <button
          type="button"
          aria-label="close recorder"
          onClick={() => {
            if (recording) stop();
            onClose();
          }}
          className="absolute top-3.5 right-3.5 p-1 text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onRecorded(f, f.name);
          e.currentTarget.value = "";
        }}
      />

      {/* Big tactile tap-to-record circle */}
      <div className="relative flex items-center justify-center">
        {recording && (
          <span
            aria-hidden="true"
            className="absolute w-24 h-24 rounded-full bg-[#9b3b34]/20 animate-ping"
          />
        )}
        <button
          type="button"
          disabled={busy}
          onClick={recording ? stop : start}
          aria-label={recording ? "stop recording" : "tap to record"}
          className={cn(
            "relative w-16 h-16 rounded-full flex items-center justify-center transition-transform cursor-pointer active:scale-95 disabled:opacity-50",
            recording
              ? "bg-[#9b3b34] text-[#f9f4f2]"
              : "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:scale-105"
          )}
        >
          {recording ? (
            <Square className="w-5 h-5 fill-current" />
          ) : (
            <Mic className="w-6 h-6" />
          )}
        </button>
      </div>

      {/* Live waveform bars when recording */}
      {recording && (
        <div className="flex items-end gap-1 h-5" aria-hidden="true">
          {[0.1, 0.3, 0.15, 0.4, 0.2, 0.35, 0.12].map((d, i) => (
            <span
              key={i}
              className="w-1 h-full bg-[#c26a5e] tc-wave-bar tc-wave-bar-active"
              style={{ animationDelay: `${d}s` }}
            />
          ))}
        </div>
      )}

      <p className="text-sm text-[var(--tc-ink)]">
        {busy
          ? "saving..."
          : recording
          ? `${formatDurationSeconds(seconds)} · tap to stop`
          : "tap to record"}
      </p>

      {error && <p className="text-xs text-[#d9776c]">{error}</p>}

      {localhostUrl && (
        <a
          href={localhostUrl}
          className="text-xs text-[var(--tc-accent)] underline underline-offset-4 hover:opacity-80"
        >
          open on localhost to use mic →
        </a>
      )}

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="inline-flex items-center gap-1.5 text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
      >
        <Upload className="w-3 h-3" />
        <span>upload audio</span>
      </button>
    </div>
  );
}
