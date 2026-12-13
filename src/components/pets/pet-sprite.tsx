"use client";

import React from "react";
import type { PetSpecies } from "@/lib/types";

export type PetPose =
  | "idle"
  | "walking"
  | "sitting"
  | "hanging"
  | "dangling"
  | "jumping"
  | "falling"
  | "sleeping"
  | "happy"
  | "grumpy"
  | "blushing"
  | "shocked"
  | "plotting";

export type PetEmotion = "♥" | "?" | "!" | "♪" | "z" | "hi" | "purr";
export type PetSpeechTone = "neutral" | "love" | "fight" | "drama";

export const PET_SPECIES_META: Record<
  PetSpecies,
  { label: string; suggestedNames: string[]; note: string }
> = {
  cat: {
    label: "cat",
    suggestedNames: ["mochi", "soot", "olive", "miso"],
    note: "curious edge-hanger",
  },
  bunny: {
    label: "bunny",
    suggestedNames: ["pip", "clover", "biscuit", "snow"],
    note: "high jumper",
  },
  fox: {
    label: "fox",
    suggestedNames: ["rust", "ember", "fern", "finn"],
    note: "swift & inquisitive",
  },
  puppy: {
    label: "puppy",
    suggestedNames: ["oat", "barley", "fig", "teddy"],
    note: "loyal & bouncy",
  },
  bird: {
    label: "bird",
    suggestedNames: ["wren", "lark", "pea", "pipit"],
    note: "light glider",
  },
};

export const PET_COLOR_OPTIONS = [
  { hex: "#8c9680", name: "sage" },
  { hex: "#d4a868", name: "honey" },
  { hex: "#d28170", name: "terracotta" },
  { hex: "#7ba2c7", name: "sky" },
  { hex: "#b28ab8", name: "lavender" },
  { hex: "#d48ea2", name: "rose" },
  { hex: "#b5afa4", name: "stone" },
] as const;

export const PET_ACCENT_SWATCHES = PET_COLOR_OPTIONS.map((c) => c.hex);

const LEGACY_PET_COLOR_NAMES: Record<string, string> = {
  "#d2cabd": "ivory",
  "#b89c74": "sand",
  "#b98276": "terracotta",
  "#7b8ea3": "slate",
  "#a68ca8": "plum",
};

export function getPetColorName(hex?: string): string {
  const lower = (hex ?? "").toLowerCase();
  return (
    PET_COLOR_OPTIONS.find((c) => c.hex.toLowerCase() === lower)?.name ??
    LEGACY_PET_COLOR_NAMES[lower] ??
    "custom"
  );
}

interface PetSpriteProps {
  species: PetSpecies;
  pose: PetPose;
  facing?: 1 | -1;
  color?: string;
  walkFrame?: number;
  swingDeg?: number;
  emotion?: PetEmotion | null;
  speech?: string | null;
  speechTone?: PetSpeechTone;
  size?: number;
  className?: string;
}

function FaceEyes({
  pose,
  y = 17.5,
  spread = 4.2,
  centerX = 18,
}: {
  pose: PetPose;
  y?: number;
  spread?: number;
  centerX?: number;
}) {
  const lx = centerX - spread;
  const rx = centerX + spread;

  if (pose === "happy" || pose === "blushing") {
    return (
      <g stroke="var(--tc-ink)" strokeWidth="1.25" fill="none" strokeLinecap="round">
        <path d={`M ${lx - 1.6} ${y + 0.5} Q ${lx} ${y - 1.4} ${lx + 1.6} ${y + 0.5}`} />
        <path d={`M ${rx - 1.6} ${y + 0.5} Q ${rx} ${y - 1.4} ${rx + 1.6} ${y + 0.5}`} />
        {pose === "blushing" && (
          <g fill="#d48ea2" stroke="none" opacity="0.75">
            <circle cx={lx - 1.4} cy={y + 2.4} r="1.2" />
            <circle cx={rx + 1.4} cy={y + 2.4} r="1.2" />
          </g>
        )}
      </g>
    );
  }

  if (pose === "grumpy") {
    return (
      <g>
        <g fill="var(--tc-ink)">
          <circle cx={lx} cy={y + 0.3} r="1.1" />
          <circle cx={rx} cy={y + 0.3} r="1.1" />
        </g>
        <g stroke="var(--tc-ink)" strokeWidth="1.2" strokeLinecap="round">
          <path d={`M ${lx - 1.8} ${y - 1.6} L ${lx + 1.3} ${y - 0.5}`} />
          <path d={`M ${rx + 1.8} ${y - 1.6} L ${rx - 1.3} ${y - 0.5}`} />
        </g>
      </g>
    );
  }

  if (pose === "sleeping") {
    return (
      <g stroke="var(--tc-ink)" strokeWidth="1.15" fill="none" strokeLinecap="round">
        <path d={`M ${lx - 1.5} ${y} Q ${lx} ${y + 1.3} ${lx + 1.5} ${y}`} />
        <path d={`M ${rx - 1.5} ${y} Q ${rx} ${y + 1.3} ${rx + 1.5} ${y}`} />
      </g>
    );
  }

  if (pose === "shocked") {
    return (
      <g>
        <g fill="var(--tc-canvas)" stroke="var(--tc-ink)" strokeWidth="1.2">
          <circle cx={lx} cy={y} r="1.65" />
          <circle cx={rx} cy={y} r="1.65" />
        </g>
        <g fill="var(--tc-ink)">
          <circle cx={lx} cy={y} r="0.55" />
          <circle cx={rx} cy={y} r="0.55" />
        </g>
      </g>
    );
  }

  if (pose === "plotting") {
    return (
      <g>
        <g fill="var(--tc-ink)">
          <circle cx={lx + 0.3} cy={y + 0.5} r="0.95" />
          <circle cx={rx + 0.3} cy={y + 0.5} r="0.95" />
        </g>
        <g stroke="var(--tc-ink)" strokeWidth="1.2" strokeLinecap="round">
          <path d={`M ${lx - 1.6} ${y - 0.7} L ${lx + 1.5} ${y - 0.3}`} />
          <path d={`M ${rx - 1.5} ${y - 0.3} L ${rx + 1.6} ${y - 0.7}`} />
        </g>
      </g>
    );
  }

  if (pose === "dangling" || pose === "falling") {
    return (
      <g fill="none" stroke="var(--tc-ink)" strokeWidth="1.2">
        <circle cx={lx} cy={y} r="1.35" />
        <circle cx={rx} cy={y} r="1.35" />
      </g>
    );
  }

  return (
    <g fill="var(--tc-ink)">
      <circle cx={lx} cy={y} r="1.15" />
      <circle cx={rx} cy={y} r="1.15" />
    </g>
  );
}

export function PetSprite({
  species,
  pose,
  facing = 1,
  color = "#8c9680",
  walkFrame = 0,
  swingDeg = 0,
  emotion = null,
  speech = null,
  speechTone = "neutral",
  size = 34,
  className = "",
}: PetSpriteProps) {
  const step = walkFrame % 4;
  const legA = pose === "walking" ? (step === 0 ? -1.8 : step === 2 ? 1.8 : 0) : 0;
  const legB = pose === "walking" ? (step === 0 ? 1.8 : step === 2 ? -1.8 : 0) : 0;
  const bobX = pose === "grumpy" ? (step % 2 === 0 ? -0.9 : 0.9) : 0;
  const bobY =
    pose === "walking"
      ? step % 2 === 1
        ? -0.9
        : 0
      : pose === "happy"
      ? step % 2 === 0
        ? -1.4
        : 0
      : pose === "grumpy"
      ? step % 2 === 1
        ? -1.0
        : 0
      : pose === "shocked"
      ? -1.8
      : pose === "idle"
      ? step === 2
        ? -0.4
        : 0
      : 0;
  const tailWag = step % 2 === 0 ? -1.4 : 1.4;
  const wingFlap = step % 2 === 0 ? -3.5 : 2.2;

  const isHanging = pose === "hanging";
  const isDangling = pose === "dangling";
  const rotateOrigin = isHanging ? "50% 4px" : isDangling ? "50% 6px" : "50% 80%";
  const bodyScaleY =
    pose === "sleeping"
      ? 0.88
      : pose === "jumping"
      ? 1.07
      : pose === "falling"
      ? 1.05
      : 1;
  const bodyScaleX = pose === "sleeping" ? 1.08 : pose === "jumping" ? 0.94 : 1;

  const coatFill = `color-mix(in srgb, ${color} 34%, var(--tc-canvas))`;
  const outlineStroke = color;
  const colorTransition: React.CSSProperties = {
    transition: "fill 180ms ease, stroke 180ms ease",
  };

  return (
    <div
      className={`relative select-none ${className}`}
      style={{
        width: size,
        height: size,
        transformOrigin: rotateOrigin,
        transform: `rotate(${swingDeg.toFixed(1)}deg)`,
      }}
    >
      {speech ? (
        <span
          aria-hidden
          className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap max-w-[150px] truncate rounded-full px-2 py-0.5 text-[10px] leading-tight font-sans tracking-normal shadow-sm"
          style={{
            backgroundColor: "var(--tc-elevated)",
            color:
              speechTone === "love"
                ? "#d48ea2"
                : speechTone === "fight"
                ? "#d28170"
                : speechTone === "drama"
                ? "#d4a868"
                : "var(--tc-ink)",
            border:
              speechTone === "love"
                ? "1px solid color-mix(in srgb, #d48ea2 65%, transparent)"
                : speechTone === "fight"
                ? "1px solid color-mix(in srgb, #d28170 65%, transparent)"
                : speechTone === "drama"
                ? "1px solid color-mix(in srgb, #d4a868 65%, transparent)"
                : "1px solid var(--tc-hairline-strong)",
          }}
        >
          {speech}
        </span>
      ) : (
        emotion && (
          <span
            aria-hidden
            className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] leading-none font-sans tracking-normal shadow-sm"
            style={{
              backgroundColor: "var(--tc-surface)",
              color: emotion === "♥" ? color : "var(--tc-ink)",
              border: "1px solid var(--tc-hairline)",
            }}
          >
            {emotion}
          </span>
        )
      )}

      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          transform: `translate(${bobX}px, ${bobY}px) scaleX(${facing * bodyScaleX}) scaleY(${bodyScaleY})`,
          transformOrigin: "18px 24px",
          transition: "transform 110ms linear",
        }}
      >
        {/* Soft shadow directly beneath paws when grounded */}
        {(pose === "idle" || pose === "walking" || pose === "sitting" || pose === "sleeping" || pose === "happy" || pose === "blushing" || pose === "grumpy" || pose === "shocked" || pose === "plotting") && (
          <ellipse
            cx="18"
            cy="33.5"
            rx={pose === "sleeping" ? 9.5 : 7.5}
            ry="1.3"
            fill="var(--tc-ink)"
            opacity="0.16"
          />
        )}

        {species === "cat" && (
          <g style={colorTransition}>
            {/* Swishing cat tail */}
            <path
              d={
                isHanging || isDangling
                  ? `M 10 25 Q ${7 + tailWag * 0.6} 31 11 34`
                  : `M 9.5 26 Q ${5 + tailWag * 0.5} 21 ${7 + tailWag} 15.5`
              }
              stroke={outlineStroke}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Ears */}
            <path
              d="M 10.5 15 L 9.5 7.5 L 15.2 11.5"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <path
              d="M 25.5 15 L 26.5 7.5 L 20.8 11.5"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="11.2" r="1.05" fill={color} opacity="0.9" />
            <circle cx="24" cy="11.2" r="1.05" fill={color} opacity="0.9" />
            {/* Body/Head */}
            <path
              d={
                isHanging
                  ? "M 10 15 Q 10 10.5 18 10.5 Q 26 10.5 26 15 L 25.5 27.5 Q 25.5 31.5 18 31.5 Q 10.5 31.5 10.5 27.5 Z"
                  : "M 9.5 17 C 9.5 11.5 13 10.5 18 10.5 C 23 10.5 26.5 11.5 26.5 17 C 26.5 20.5 26 23.5 26 26.8 C 26 29.8 23.5 31 18 31 C 12.5 31 10 29.8 10 26.8 C 10 23.5 9.5 20.5 9.5 17 Z"
              }
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
            />
            <FaceEyes pose={pose} y={17.5} spread={4.1} />
            {/* Rosy cheeks + tinted nose */}
            <circle cx="12.2" cy="20.4" r="1.1" fill={color} opacity="0.55" />
            <circle cx="23.8" cy="20.4" r="1.1" fill={color} opacity="0.55" />
            <circle cx="18" cy="20.4" r="1.5" fill={color} />
            {/* Whiskers */}
            <g stroke={outlineStroke} strokeWidth="0.9" strokeLinecap="round" opacity="0.72">
              <path d="M 7.5 19.2 L 11.2 19.8" />
              <path d="M 7.8 21.5 L 11.2 21.2" />
              <path d="M 28.5 19.2 L 24.8 19.8" />
              <path d="M 28.2 21.5 L 24.8 21.2" />
            </g>
            {/* Hanging paws gripping top ledge OR walking/resting paws */}
            {isHanging ? (
              <g fill={coatFill} stroke={outlineStroke} strokeWidth="1.4">
                <path d="M 11.5 10.5 C 11 5.5 13 3.2 14.4 4.8 C 15 6.2 14.6 9.5 14.5 10.5" />
                <path d="M 24.5 10.5 C 25 5.5 23 3.2 21.6 4.8 C 21 6.2 21.4 9.5 21.5 10.5" />
              </g>
            ) : (
              <g stroke={outlineStroke} strokeWidth="1.45" strokeLinecap="round">
                <path d={`M 13.5 30.8 L ${13.5 + legA} ${isDangling ? 34.4 : 33.2}`} />
                <path d={`M 22.5 30.8 L ${22.5 + legB} ${isDangling ? 34.4 : 33.2}`} />
              </g>
            )}
          </g>
        )}

        {species === "bunny" && (
          <g style={colorTransition}>
            {/* Fluffy bunny tail puff */}
            <circle
              cx="9.2"
              cy={isHanging || isDangling ? 27 : 26}
              r="2.4"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.4"
            />
            {/* Tall bunny ears */}
            <path
              d={
                pose === "jumping" || pose === "happy"
                  ? "M 13.5 13 C 11.5 5 13.5 2.6 15.5 4.2 C 16.8 5.5 16.5 10 16.2 13"
                  : "M 13.5 13 C 12 6 13.6 3.5 15.4 4.5 C 16.7 5.5 16.5 10 16.2 13"
              }
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <path
              d={
                pose === "jumping" || pose === "happy"
                  ? "M 22.5 13 C 24.5 5 22.5 2.6 20.5 4.2 C 19.2 5.5 19.5 10 19.8 13"
                  : "M 22.5 13 C 24 6 22.4 3.5 20.6 4.5 C 19.3 5.5 19.5 10 19.8 13"
              }
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <path d="M 14.7 10.6 L 14.7 6.3" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M 21.3 10.6 L 21.3 6.3" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
            {/* Round body */}
            <ellipse
              cx="18"
              cy="22"
              rx="8.3"
              ry="9.2"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
            />
            <FaceEyes pose={pose} y={19.4} spread={3.9} />
            <circle cx="12.5" cy="21.6" r="1.1" fill={color} opacity="0.55" />
            <circle cx="23.5" cy="21.6" r="1.1" fill={color} opacity="0.55" />
            <circle cx="18" cy="21.6" r="1.35" fill={color} />
            <path
              d="M 16.4 23.3 Q 18 24.4 19.6 23.3"
              stroke={outlineStroke}
              strokeWidth="1"
              strokeLinecap="round"
            />
            {isHanging ? (
              <g fill={coatFill} stroke={outlineStroke} strokeWidth="1.4">
                <path d="M 11.2 15.5 C 10.2 9 11.4 3.6 12.8 4.4 C 13.7 5.2 13.4 11 13.4 14" />
                <path d="M 24.8 15.5 C 25.8 9 24.6 3.6 23.2 4.4 C 22.3 5.2 22.6 11 22.6 14" />
              </g>
            ) : (
              <g stroke={outlineStroke} strokeWidth="1.45" strokeLinecap="round">
                <path d={`M 13.8 30.8 L ${14.2 + legA} ${isDangling ? 34.5 : 33.2}`} />
                <path d={`M 22.2 30.8 L ${21.8 + legB} ${isDangling ? 34.5 : 33.2}`} />
              </g>
            )}
          </g>
        )}

        {species === "fox" && (
          <g style={colorTransition}>
            {/* Fluffy fox brush tail with accent tip */}
            <path
              d={
                isHanging || isDangling
                  ? `M 10.2 26 Q ${5.5 + tailWag * 0.5} 30 9.5 34.5 Q 13 33.5 13.5 29`
                  : `M 10.5 26.5 Q ${4 + tailWag * 0.5} 22 ${6 + tailWag} 15.5 Q 10.5 17 11.5 24.5`
              }
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle
              cx={isHanging || isDangling ? 9.5 : 6 + tailWag}
              cy={isHanging || isDangling ? 33.8 : 16.2}
              r="1.75"
              fill={color}
            />
            {/* Pointy fox ears */}
            <path
              d="M 10 16 L 8.5 7 L 15.2 11.5"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <path
              d="M 26 16 L 27.5 7 L 20.8 11.5"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <circle cx="9.6" cy="9.2" r="1.25" fill={color} />
            <circle cx="26.4" cy="9.2" r="1.25" fill={color} />
            {/* Cheeked fox head & body */}
            <path
              d="M 9.2 17.5 Q 9.5 11.2 18 11.2 Q 26.5 11.2 26.8 17.5 L 25.4 27.5 Q 25 31 18 31 Q 11 31 10.6 27.5 Z"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
            />
            {/* Fox cheek tuft markings */}
            <path d="M 10.5 21.5 Q 14.5 20.8 18 22.8 Q 21.5 20.8 25.5 21.5" stroke={color} strokeWidth="1.2" opacity="0.9" />
            <FaceEyes pose={pose} y={17.8} spread={4.1} />
            <circle cx="18" cy="21" r="1.35" fill="var(--tc-ink)" />
            {isHanging ? (
              <g fill={coatFill} stroke={outlineStroke} strokeWidth="1.4">
                <path d="M 11.5 11.5 C 11.2 6 12.8 3.2 14.2 4.8 C 14.6 6.8 14.4 10 14.4 11.5" />
                <path d="M 24.5 11.5 C 24.8 6 23.2 3.2 21.8 4.8 C 21.4 6.8 21.6 10 21.6 11.5" />
              </g>
            ) : (
              <g stroke={outlineStroke} strokeWidth="1.45" strokeLinecap="round">
                <path d={`M 13.5 30.8 L ${13.5 + legA} ${isDangling ? 34.4 : 33.2}`} />
                <path d={`M 22.5 30.8 L ${22.5 + legB} ${isDangling ? 34.4 : 33.2}`} />
              </g>
            )}
          </g>
        )}

        {species === "puppy" && (
          <g style={colorTransition}>
            {/* Wagging puppy tail */}
            <path
              d={`M 9.8 26.5 Q ${6.5 + tailWag * 0.7} 23 ${7.5 + tailWag} 19`}
              stroke={outlineStroke}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Rounded body */}
            <path
              d="M 10 18 C 10 11.5 13.2 10.5 18 10.5 C 22.8 10.5 26 11.5 26 18 L 25.6 27.5 C 25.6 30.2 23.2 31 18 31 C 12.8 31 10.4 30.2 10.4 27.5 Z"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
            />
            {/* Floppy puppy ears */}
            <path
              d="M 10.5 13 C 7.2 14 6.6 19 8.6 20.6 C 9.8 21.2 10.8 19.6 10.8 17"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
            />
            <path
              d="M 25.5 13 C 28.8 14 29.4 19 27.4 20.6 C 26.2 21.2 25.2 19.6 25.2 17"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
            />
            {/* Little collar/tag accent */}
            <path d="M 13 25.2 Q 18 26.6 23 25.2" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="18" cy="26.5" r="1.3" fill={color} />
            <FaceEyes pose={pose} y={16.8} spread={3.9} />
            {/* Snout & nose */}
            <ellipse cx="18" cy="19.8" rx="2.4" ry="1.6" fill="var(--tc-canvas)" stroke={outlineStroke} strokeWidth="1" />
            <circle cx="18" cy="19.3" r="1.05" fill="var(--tc-ink)" />
            {pose === "happy" && (
              <path d="M 17.2 21.2 Q 18 23.1 18.8 21.2" fill={color} stroke={color} strokeWidth="0.8" />
            )}
            {isHanging ? (
              <g fill={coatFill} stroke={outlineStroke} strokeWidth="1.4">
                <path d="M 11.6 11 C 11 5.5 13 3.2 14.3 4.8 C 14.8 6.4 14.5 9.5 14.4 11" />
                <path d="M 24.4 11 C 25 5.5 23 3.2 21.7 4.8 C 21.2 6.4 21.5 9.5 21.6 11" />
              </g>
            ) : (
              <g stroke={outlineStroke} strokeWidth="1.45" strokeLinecap="round">
                <path d={`M 13.5 30.8 L ${13.5 + legA} ${isDangling ? 34.4 : 33.2}`} />
                <path d={`M 22.5 30.8 L ${22.5 + legB} ${isDangling ? 34.4 : 33.2}`} />
              </g>
            )}
          </g>
        )}

        {species === "bird" && (
          <g style={colorTransition}>
            {/* Tail feathers */}
            <path
              d={`M 9 23 L 4.5 ${20.5 + tailWag * 0.4} L 8.5 25.5`}
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            {/* Top feather tuft */}
            <path
              d="M 17 11 Q 15.5 6.8 18.2 7.5 Q 19.6 8 18.8 11"
              fill={color}
              stroke={outlineStroke}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            {/* Plump round songbird body */}
            <ellipse
              cx="18"
              cy="20.8"
              rx="8.4"
              ry="8.8"
              fill={coatFill}
              stroke={outlineStroke}
              strokeWidth="1.45"
            />
            {/* Wing (flaps when jumping, falling, hanging, or happy!) */}
            <path
              d={
                pose === "jumping" || pose === "falling" || pose === "happy"
                  ? `M 12.2 19.5 Q 6.5 ${16 + wingFlap * 0.6} 10.5 22.5`
                  : "M 12.4 19.8 Q 10.2 24.8 16.8 24.6 Q 17.5 20.4 12.4 19.8 Z"
              }
              fill={color}
              fillOpacity="0.35"
              stroke={outlineStroke}
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <FaceEyes pose={pose} y={17.5} spread={3.7} centerX={18.5} />
            {/* Beak */}
            <path
              d="M 18 19.2 L 21.8 20.1 L 18 21.2 Z"
              fill={color}
              stroke={outlineStroke}
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            {/* Tiny hanging claws OR twig legs */}
            {isHanging ? (
              <g fill={coatFill} stroke={outlineStroke} strokeWidth="1.3" strokeLinecap="round">
                <path d="M 14 12.2 L 13.8 4.8" />
                <path d="M 22 12.2 L 22.2 4.8" />
              </g>
            ) : (
              <g stroke={outlineStroke} strokeWidth="1.3" strokeLinecap="round">
                <path d={`M 15.4 29.4 L ${15.4 + legA} ${isDangling ? 34.4 : 33.2}`} />
                <path d={`M 20.6 29.4 L ${20.6 + legB} ${isDangling ? 34.4 : 33.2}`} />
              </g>
            )}
          </g>
        )}
      </svg>
    </div>
  );
}
