"use client";

import React, { useEffect, useState } from "react";
import { motion, useReducedMotion, AnimatePresence } from "motion/react";
import { useMascot, type MascotState } from "./mascot-context";
import { cn } from "@/lib/utils";

interface PipMascotProps {
  state?: MascotState;
  whisper?: string | null;
  size?: "sm" | "md" | "lg";
  interactive?: boolean;
  className?: string;
  showWhisper?: boolean;
}

const DEFAULT_WHISPERS: Record<MascotState, string[]> = {
  idle: [
    "keeping today safe for later.",
    "no rush.",
  ],
  greeting: [
    "welcome back.",
    "good to see you here.",
  ],
  waiting: [
    "still sealed.",
    "waiting quietly.",
  ],
  writing: [
    "write how it actually felt.",
    "take your time.",
  ],
  recording: [
    "listening.",
    "your voice will carry.",
  ],
  sealing: [
    "tucking this away.",
    "sealed.",
  ],
  sleeping: [
    "resting quietly.",
    "tap whenever you're ready.",
  ],
  waking: [
    "something is ready to open.",
    "time has passed.",
  ],
  celebrating: [
    "welcome back, yesterday.",
    "opened.",
  ],
};

export function PipMascot({
  state: propState,
  whisper: propWhisper,
  size = "sm",
  interactive = true,
  className,
  showWhisper = true,
}: PipMascotProps) {
  const ctx = useMascot();
  const prefersReduced = useReducedMotion();
  const activeState = propState ?? ctx.state;
  const [clickedPulse, setClickedPulse] = useState(0);
  const [localWhisper, setLocalWhisper] = useState<string | null>(null);
  const [blink, setBlink] = useState(false);

  const activeWhisper =
    localWhisper ?? propWhisper ?? ctx.whisper ?? null;

  useEffect(() => {
    if (prefersReduced || activeState === "sleeping") return;
    const interval = setInterval(() => {
      setBlink(true);
      const t = setTimeout(() => setBlink(false), 140);
      return () => clearTimeout(t);
    }, 4800);
    return () => clearInterval(interval);
  }, [prefersReduced, activeState]);

  const handleClick = () => {
    if (!interactive) return;
    setClickedPulse((c) => c + 1);
    const pool = DEFAULT_WHISPERS[activeState];
    const line = pool[clickedPulse % pool.length];
    setLocalWhisper(line);
    setTimeout(() => {
      setLocalWhisper((curr) => (curr === line ? null : curr));
    }, 3200);
  };

  const dims =
    size === "sm" ? "w-8 h-8" : size === "lg" ? "w-16 h-16" : "w-11 h-11";

  const bodyAnim = (() => {
    if (prefersReduced) return { y: 0, rotate: 0, scale: 1 };
    switch (activeState) {
      case "idle":
        return {
          y: [0, -2, 0],
          transition: { duration: 4.5, repeat: Infinity, ease: "easeInOut" as const },
        };
      case "greeting":
        return {
          y: [0, -2.5, 0],
          rotate: [-2, 3, -1, 0],
          transition: { duration: 2.8, repeat: Infinity, ease: "easeInOut" as const },
        };
      case "waiting":
        return {
          y: [0, -1.5, 0],
          rotate: [-1.5, 1.5, -1.5],
          transition: { duration: 5, repeat: Infinity, ease: "easeInOut" as const },
        };
      case "writing":
        return {
          y: [0, -1, 0],
          rotate: [2, 4, 2],
          transition: { duration: 1.8, repeat: Infinity, ease: "easeInOut" as const },
        };
      case "recording":
        return {
          scale: [1, 1.04 + Math.min(0.08, ctx.audioLevel * 0.12), 1],
          transition: { duration: 1.1, repeat: Infinity, ease: "easeInOut" as const },
        };
      case "sealing":
        return {
          scale: [1, 0.92, 1.04, 1],
          transition: { duration: 1.2, repeat: Infinity, ease: "easeInOut" as const },
        };
      case "sleeping":
        return {
          y: [1.5, 3, 1.5],
          scaleY: [1, 0.96, 1],
          transition: { duration: 5, repeat: Infinity, ease: "easeInOut" as const },
        };
      case "waking":
        return {
          y: [2, -3, 0],
          transition: { duration: 1.6, repeat: Infinity, ease: "easeInOut" as const },
        };
      case "celebrating":
        return {
          y: [0, -5, 0, -3, 0],
          rotate: [-3, 3, -2, 2, 0],
          transition: { duration: 2, repeat: Infinity, ease: "easeInOut" as const },
        };
    }
  })();

  const isEyesClosed =
    activeState === "sleeping" || (blink && activeState !== "waking");
  const isJoyfulEyes = activeState === "celebrating" || activeState === "greeting";

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <motion.button
        type="button"
        onClick={handleClick}
        aria-label={`pip (${activeState})`}
        whileTap={interactive && !prefersReduced ? { scale: 0.92 } : undefined}
        whileHover={interactive && !prefersReduced ? { scale: 1.06 } : undefined}
        className={cn(
          "relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--tc-accent)]",
          interactive ? "cursor-pointer" : "cursor-default",
          dims
        )}
      >
        <motion.svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full overflow-visible"
          animate={bodyAnim}
          key={clickedPulse}
        >
          {/* Minimalist ink-contour folded note creature */}
          <path
            d="M16 24 C16 18 22 15 32 15 C42 15 48 18 48 24 L49 42 C49 47 43 50 32 50 C21 50 15 47 15 42 Z"
            fill="var(--tc-elevated)"
            stroke="var(--tc-ink)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Subtle top ear folds */}
          <path
            d="M17 24 L13 14 L23 18"
            fill="var(--tc-surface)"
            stroke="var(--tc-ink)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M47 24 L51 14 L41 18"
            fill="var(--tc-surface)"
            stroke="var(--tc-ink)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Tiny center seal dot */}
          <circle
            cx="32"
            cy="39"
            r="2.6"
            fill={activeState === "recording" ? "#c26a5e" : "var(--tc-accent)"}
          />

          {/* Eyes */}
          {isEyesClosed ? (
            <g stroke="var(--tc-ink)" strokeWidth="1.4" strokeLinecap="round">
              <path d="M23 28 Q25.5 30 28 28" />
              <path d="M36 28 Q38.5 30 41 28" />
            </g>
          ) : isJoyfulEyes ? (
            <g stroke="var(--tc-ink)" strokeWidth="1.5" strokeLinecap="round">
              <path d="M23 28 Q25.5 25.5 28 28" />
              <path d="M36 28 Q38.5 25.5 41 28" />
            </g>
          ) : (
            <g>
              <circle cx="25.5" cy="27.5" r="1.7" fill="var(--tc-ink)" />
              <circle cx="38.5" cy="27.5" r="1.7" fill="var(--tc-ink)" />
            </g>
          )}
        </motion.svg>
      </motion.button>

      {showWhisper && (
        <AnimatePresence mode="wait">
          {activeWhisper && (
            <motion.span
              key={activeWhisper}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="text-xs text-[var(--tc-muted)] tc-lower"
            >
              {activeWhisper}
            </motion.span>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
