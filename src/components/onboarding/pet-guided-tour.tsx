"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { usePets } from "@/components/pets/pet-context";
import {
  PET_COLOR_OPTIONS,
  PET_SPECIES_META,
  PetSprite,
  type PetEmotion,
  type PetPose,
} from "@/components/pets/pet-sprite";
import type { PetCompanion, PetSpecies } from "@/lib/types";
import { cn } from "@/lib/utils";

const TOUR_DONE_PREFIX = "tc-pet-tour-done-v2:";
const GUEST_PET_SESSION_KEY = "tc-guest-pet-v1";
const ALL_SPECIES: PetSpecies[] = ["cat", "bunny", "fox", "puppy", "bird"];
const PET_SIZE = 54;

interface TourStepDef {
  id: string;
  selectors: string[];
  allowCenteredFallback?: boolean;
  pose: PetPose;
  emotion: PetEmotion | null;
  getContent: (
    matchedSelector: string | null,
    pet: PetCompanion
  ) => {
    title: string;
    body: string;
  };
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface ResolvedStep {
  def: TourStepDef;
  matchedSelector: string | null;
}

type TailSide = "left" | "right" | "top" | "bottom";

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

function buildTourSteps(): TourStepDef[] {
  return [
    {
      id: "welcome",
      selectors: ['[data-tour="home-greeting"]'],
      allowCenteredFallback: true,
      pose: "happy",
      emotion: "hi",
      getContent: (_matched, pet) => ({
        title: `hi, i'm ${pet.name}`,
        body: "your private encrypted space — follow me for a quick look.",
      }),
    },
    {
      id: "today",
      selectors: ['[data-tour="quick-capture"]', '[data-tour="empty-setup"]'],
      pose: "idle",
      emotion: "!",
      getContent: (matched) =>
        matched === '[data-tour="empty-setup"]'
          ? {
              title: "make it yours",
              body: "set your name and pick a mood theme anytime.",
            }
          : {
              title: "today's capture",
              body: "jot a note or drop a 1-tap voicemail onto today.",
            },
    },
    {
      id: "write",
      selectors: [
        '[data-tour="nav-write"]',
        '[data-tour="mobile-write"]',
        '[data-tour="first-capsule-cta"]',
      ],
      pose: "happy",
      emotion: "♪",
      getContent: () => ({
        title: "write",
        body: "blend writing, photos, voicemails & songs — journal or seal for later.",
      }),
    },
    {
      id: "calendar",
      selectors: [
        '[data-tour="nav-calendar"]',
        '[data-tour="calendar-strip"]',
        '[data-tour="mobile-calendar"]',
      ],
      pose: "idle",
      emotion: "?",
      getContent: () => ({
        title: "calendar",
        body: "all your daily notes, voicemails, milestones & unlock dates.",
      }),
    },
    {
      id: "capsules",
      selectors: [
        '[data-tour="nav-capsules"]',
        '[data-tour="featured-capsule"]',
        '[data-tour="mobile-capsules"]',
      ],
      pose: "happy",
      emotion: "!",
      getContent: () => ({
        title: "capsules",
        body: "your drafts, journals & sealed envelopes counting down.",
      }),
    },
    {
      id: "together",
      selectors: ['[data-tour="nav-together"]'],
      allowCenteredFallback: true,
      pose: "blushing",
      emotion: "♥",
      getContent: () => ({
        title: "together",
        body: "seal separate private envelopes with someone until reveal day.",
      }),
    },
    {
      id: "reminders",
      selectors: ['[data-tour="nav-reminders"]'],
      pose: "idle",
      emotion: "!",
      getContent: () => ({
        title: "reminders",
        body: "quiet alerts when a capsule is ready to open.",
      }),
    },
    {
      id: "profile",
      selectors: ['[data-tour="nav-profile"]', '[data-tour="mobile-profile"]'],
      pose: "idle",
      emotion: "♪",
      getContent: () => ({
        title: "you & settings",
        body: "themes, fonts, privacy — or replay this tour anytime.",
      }),
    },
    {
      id: "companions",
      selectors: ['[data-tour="nav-pets"]'],
      allowCenteredFallback: true,
      pose: "happy",
      emotion: "♥",
      getContent: () => ({
        title: "choose your pets",
        body: "tap this paw to adopt & color your own tiny companions — bye!",
      }),
    },
  ];
}

function pickRandomFallbackPet(): PetCompanion {
  const species = ALL_SPECIES[Math.floor(Math.random() * ALL_SPECIES.length)];
  const names = PET_SPECIES_META[species].suggestedNames;
  const name = names[Math.floor(Math.random() * names.length)];
  const color =
    PET_COLOR_OPTIONS[Math.floor(Math.random() * PET_COLOR_OPTIONS.length)].hex;
  return {
    id: `guide-pet-${species}`,
    name,
    species,
    color,
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function readStoredGuestPet(): PetCompanion | null {
  try {
    const raw = window.sessionStorage.getItem(GUEST_PET_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PetCompanion;
    if (parsed && parsed.species && parsed.name && parsed.color) {
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function isElementVisible(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(el);
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    style.opacity !== "0"
  );
}

function findMatchingSelector(selectors: string[]): string | null {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (isElementVisible(el)) return sel;
  }
  return null;
}

function measureSelector(selector: string | null): SpotlightRect | null {
  if (!selector) return null;
  const el = document.querySelector(selector);
  if (!isElementVisible(el)) return null;
  const r = el.getBoundingClientRect();
  return {
    top: r.top,
    left: r.left,
    width: r.width,
    height: r.height,
  };
}

function computeTourLayout(
  spot: SpotlightRect | null,
  vw: number,
  vh: number
): {
  petLeft: number;
  petTop: number;
  petFacing: 1 | -1;
  bubbleLeft: number;
  bubbleTop: number;
  bubbleWidth: number;
  tailSide: TailSide;
  tailOffset: number;
} {
  const bubbleWidth = clamp(268, 220, vw - 24);
  const estBubbleH = 118;
  const pad = 12;

  if (!spot) {
    if (vw >= 540) {
      const groupWidth = 66 + bubbleWidth;
      const groupLeft = Math.round((vw - groupWidth) / 2);
      const petLeft = groupLeft;
      const petTop = Math.round(vh / 2 - 27);
      const bubbleLeft = groupLeft + 66;
      const bubbleTop = Math.round(vh / 2 - estBubbleH / 2);
      return {
        petLeft,
        petTop,
        petFacing: 1,
        bubbleLeft,
        bubbleTop,
        bubbleWidth,
        tailSide: "left",
        tailOffset: clamp(petTop + 26 - bubbleTop - 5, 16, 80),
      };
    }

    const petLeft = Math.round(vw / 2 - PET_SIZE / 2);
    const petTop = Math.round(vh / 2 - 84);
    const bubbleLeft = Math.round((vw - bubbleWidth) / 2);
    const bubbleTop = Math.round(vh / 2 - 16);
    return {
      petLeft,
      petTop,
      petFacing: 1,
      bubbleLeft,
      bubbleTop,
      bubbleWidth,
      tailSide: "top",
      tailOffset: clamp(petLeft + 27 - bubbleLeft - 5, 18, bubbleWidth - 28),
    };
  }

  // Mobile / compact viewport: stack pet & speech bubble vertically
  if (vw < 540) {
    const petLeft = clamp(
      Math.round(spot.left + spot.width / 2 - PET_SIZE / 2),
      16,
      vw - PET_SIZE - 16
    );
    const bubbleLeft = clamp(
      Math.round(spot.left + spot.width / 2 - bubbleWidth / 2),
      pad,
      vw - bubbleWidth - pad
    );

    if (spot.top > vh - 140) {
      const petTop = Math.max(76, Math.round(spot.top - 66));
      const bubbleTop = Math.max(58, petTop - estBubbleH - 12);
      return {
        petLeft,
        petTop,
        petFacing: 1,
        bubbleLeft,
        bubbleTop,
        bubbleWidth,
        tailSide: "bottom",
        tailOffset: clamp(petLeft + 27 - bubbleLeft - 5, 18, bubbleWidth - 28),
      };
    }

    const petTop = clamp(
      Math.round(spot.top + spot.height + 12),
      68,
      vh - estBubbleH - 80
    );
    const bubbleTop = clamp(petTop + 62, 68, vh - estBubbleH - pad);
    return {
      petLeft,
      petTop,
      petFacing: 1,
      bubbleLeft,
      bubbleTop,
      bubbleWidth,
      tailSide: "top",
      tailOffset: clamp(petLeft + 27 - bubbleLeft - 5, 18, bubbleWidth - 28),
    };
  }

  // Wide viewport: top bar items — perch pet right below highlighted link/icon
  if (spot.top < 80) {
    const petTop = Math.round(spot.top + spot.height + 14);
    const petLeft = clamp(
      Math.round(spot.left + spot.width / 2 - PET_SIZE / 2),
      20,
      vw - PET_SIZE - 20
    );
    const placeBubbleLeft = petLeft > vw * 0.52;
    const bubbleLeft = placeBubbleLeft
      ? clamp(petLeft - bubbleWidth - 14, pad, vw - bubbleWidth - pad)
      : clamp(petLeft + 66, pad, vw - bubbleWidth - pad);
    const bubbleTop = clamp(petTop - 12, 60, vh - estBubbleH - pad);

    return {
      petLeft,
      petTop,
      petFacing: placeBubbleLeft ? -1 : 1,
      bubbleLeft,
      bubbleTop,
      bubbleWidth,
      tailSide: placeBubbleLeft ? "right" : "left",
      tailOffset: clamp(petTop + 26 - bubbleTop - 5, 16, 82),
    };
  }

  // Wide viewport: page body sections — pet hops up beside bottom-left (or top-left) edge
  const spaceBelow = vh - (spot.top + spot.height);
  let petTop: number;
  if (spaceBelow >= 135) {
    petTop = Math.round(spot.top + spot.height + 14);
  } else if (spot.top >= 150) {
    petTop = Math.max(66, Math.round(spot.top - 84));
  } else {
    petTop = clamp(vh - estBubbleH - 22, 68, vh - 130);
  }

  const petLeft = clamp(
    Math.round(spot.left + 10),
    20,
    vw - bubbleWidth - 88
  );
  const bubbleLeft = clamp(petLeft + 66, pad, vw - bubbleWidth - pad);
  const bubbleTop = clamp(petTop - 12, 62, vh - estBubbleH - pad);

  return {
    petLeft,
    petTop,
    petFacing: 1,
    bubbleLeft,
    bubbleTop,
    bubbleWidth,
    tailSide: "left",
    tailOffset: clamp(petTop + 26 - bubbleTop - 5, 16, 82),
  };
}

export function PetGuidedTour() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const { user, loading } = useAuth();
  const {
    guestRandomPet,
    replayTourNonce,
    setTourActive,
    requestOpenPetMenu,
  } = usePets();

  const maskId = useId();
  const titleId = useId();
  const descId = useId();

  const [phase, setPhase] = useState<"idle" | "active" | "farewell">("idle");
  const [steps, setSteps] = useState<ResolvedStep[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [spot, setSpot] = useState<SpotlightRect | null>(null);
  const [farewellPoint, setFarewellPoint] = useState<{
    top: number;
    left: number;
    facing: 1 | -1;
    text: string;
  }>({ top: 120, left: 120, facing: 1, text: "see you around!" });
  const [hopping, setHopping] = useState(false);
  const [travelFacing, setTravelFacing] = useState<1 | -1 | null>(null);
  const [guidePet, setGuidePet] = useState<PetCompanion | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  const primaryBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastReplayHandledRef = useRef(0);
  const prevPetXRef = useRef<number | null>(null);
  const farewellTimerRef = useRef<number | null>(null);
  const hopTimerRef = useRef<number | null>(null);

  const allStepDefs = useMemo(() => buildTourSteps(), []);

  const isRealAccountOnHome =
    Boolean(user) && !user?.isDemoAccount && !loading && pathname === "/";

  const beginTour = useCallback(
    (forceReplay = false) => {
      if (!user || user.isDemoAccount || pathname !== "/") return;
      const doneKey = `${TOUR_DONE_PREFIX}${user.id}`;
      try {
        if (!forceReplay && window.localStorage.getItem(doneKey) === "1") {
          return;
        }
      } catch {
        // Ignore storage errors
      }

      const resolved: ResolvedStep[] = [];
      for (const def of allStepDefs) {
        const matchedSelector = findMatchingSelector(def.selectors);
        if (matchedSelector || def.allowCenteredFallback) {
          resolved.push({ def, matchedSelector });
        }
      }
      if (resolved.length === 0) return;

      const chosenPet =
        guestRandomPet ?? readStoredGuestPet() ?? pickRandomFallbackPet();

      prevPetXRef.current = null;
      setGuidePet(chosenPet);
      setSteps(resolved);
      setStepIdx(0);
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      setPhase("active");
      setTourActive(true);
    },
    [allStepDefs, guestRandomPet, pathname, setTourActive, user]
  );

  useEffect(() => {
    return () => {
      if (farewellTimerRef.current) window.clearTimeout(farewellTimerRef.current);
      if (hopTimerRef.current) window.clearTimeout(hopTimerRef.current);
    };
  }, []);

  // Auto-start once per real user on Home
  useEffect(() => {
    if (!isRealAccountOnHome || phase !== "idle") return;
    const timer = window.setTimeout(() => {
      beginTour(false);
    }, 680);
    return () => window.clearTimeout(timer);
  }, [isRealAccountOnHome, phase, beginTour]);

  // Manual replay triggered from Profile / Command Palette
  useEffect(() => {
    if (!isRealAccountOnHome || replayTourNonce === 0) return;
    if (replayTourNonce === lastReplayHandledRef.current) return;
    lastReplayHandledRef.current = replayTourNonce;
    const timer = window.setTimeout(() => {
      beginTour(true);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [isRealAccountOnHome, replayTourNonce, beginTour]);

  // Stop cleanly if signed out or navigated away
  useEffect(() => {
    if (phase === "idle") return;
    if (!user || user.isDemoAccount || pathname !== "/") {
      const id = window.setTimeout(() => {
        setPhase("idle");
        setTourActive(false);
      }, 0);
      return () => window.clearTimeout(id);
    }
  }, [phase, user, pathname, setTourActive]);

  const currentStep = steps[stepIdx] ?? null;

  // Scroll target into view & measure spotlight rect
  useEffect(() => {
    if (phase !== "active" || !currentStep) return;
    let cancelled = false;

    const selector =
      findMatchingSelector(currentStep.def.selectors) ??
      currentStep.matchedSelector;

    if (selector) {
      const target = document.querySelector(selector);
      if (isElementVisible(target)) {
        const r = target.getBoundingClientRect();
        const isSticky =
          window.getComputedStyle(target).position === "fixed" ||
          Boolean(target.closest("header, nav"));
        if (
          !isSticky &&
          (r.top < 84 || r.bottom > window.innerHeight - 120)
        ) {
          target.scrollIntoView({
            behavior: prefersReduced ? "auto" : "smooth",
            block: "center",
            inline: "nearest",
          });
        }
      }
    }

    const updateMeasure = () => {
      if (cancelled) return;
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const liveSel =
        findMatchingSelector(currentStep.def.selectors) ??
        currentStep.matchedSelector;
      setSpot(measureSelector(liveSel));
    };

    const initTimer = window.setTimeout(updateMeasure, 30);
    const settleTimer = window.setTimeout(updateMeasure, 380);
    window.addEventListener("resize", updateMeasure, { passive: true });
    window.addEventListener("scroll", updateMeasure, { passive: true });

    return () => {
      cancelled = true;
      window.clearTimeout(initTimer);
      window.clearTimeout(settleTimer);
      window.removeEventListener("resize", updateMeasure);
      window.removeEventListener("scroll", updateMeasure);
    };
  }, [phase, currentStep, prefersReduced]);

  const layout = useMemo(
    () => computeTourLayout(spot, viewport.w, viewport.h),
    [spot, viewport.w, viewport.h]
  );

  // Hop arc & travel direction whenever step / pet coordinates change
  useEffect(() => {
    if (phase !== "active") return;
    const prevX = prevPetXRef.current;
    const dx = prevX === null ? 0 : layout.petLeft - prevX;
    prevPetXRef.current = layout.petLeft;

    const startHop = window.setTimeout(() => {
      if (Math.abs(dx) > 10) {
        setTravelFacing(dx > 0 ? 1 : -1);
      }
      setHopping(true);
      primaryBtnRef.current?.focus({ preventScroll: true });
    }, 16);

    if (hopTimerRef.current) window.clearTimeout(hopTimerRef.current);
    hopTimerRef.current = window.setTimeout(() => {
      setHopping(false);
      setTravelFacing(null);
    }, 360);

    return () => {
      window.clearTimeout(startHop);
    };
  }, [phase, stepIdx, layout.petLeft]);

  const finishTour = useCallback(
    (reason: "done" | "choose" | "skip") => {
      if (user && !user.isDemoAccount) {
        try {
          window.localStorage.setItem(`${TOUR_DONE_PREFIX}${user.id}`, "1");
        } catch {
          // Ignore storage errors
        }
      }

      if (reason === "skip" || prefersReduced) {
        setPhase("idle");
        setTourActive(false);
        if (reason === "choose") {
          requestOpenPetMenu();
        }
        return;
      }

      setFarewellPoint({
        top: layout.petTop,
        left: layout.petLeft,
        facing: layout.petFacing,
        text: reason === "choose" ? "have fun choosing!" : "see you around!",
      });
      setPhase("farewell");
      if (farewellTimerRef.current) window.clearTimeout(farewellTimerRef.current);
      farewellTimerRef.current = window.setTimeout(() => {
        setPhase("idle");
        setTourActive(false);
        if (reason === "choose") {
          requestOpenPetMenu();
        }
      }, 820);
    },
    [
      user,
      prefersReduced,
      setTourActive,
      requestOpenPetMenu,
      layout.petTop,
      layout.petLeft,
      layout.petFacing,
    ]
  );

  // Keyboard shortcuts
  useEffect(() => {
    if (phase !== "active") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finishTour("skip");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (stepIdx < steps.length - 1) {
          setStepIdx((i) => i + 1);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (stepIdx > 0) {
          setStepIdx((i) => i - 1);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, stepIdx, steps.length, finishTour]);

  if (phase === "idle" || !guidePet) return null;

  if (phase === "farewell") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[80]"
      >
        <motion.div
          initial={{ opacity: 1, y: 0, scale: 1 }}
          animate={{ opacity: 0, y: -24, scale: 0.7 }}
          transition={{ duration: 0.78, ease: [0.22, 1, 0.36, 1] }}
          className="fixed"
          style={{
            top: farewellPoint.top,
            left: farewellPoint.left,
          }}
        >
          <PetSprite
            species={guidePet.species}
            pose="happy"
            facing={farewellPoint.facing}
            color={guidePet.color}
            emotion="♥"
            speech={farewellPoint.text}
            speechTone="love"
            size={PET_SIZE}
          />
        </motion.div>
      </div>
    );
  }

  if (!currentStep) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === steps.length - 1;
  const matched =
    findMatchingSelector(currentStep.def.selectors) ??
    currentStep.matchedSelector;
  const content = currentStep.def.getContent(matched, guidePet);

  const cutX = spot ? Math.max(4, spot.left - 8) : 0;
  const cutY = spot ? Math.max(4, spot.top - 8) : 0;
  const cutW = spot ? spot.width + 16 : 0;
  const cutH = spot ? spot.height + 16 : 0;

  const tailStyle: React.CSSProperties =
    layout.tailSide === "left"
      ? { left: -5, top: layout.tailOffset }
      : layout.tailSide === "right"
      ? { right: -5, top: layout.tailOffset }
      : layout.tailSide === "top"
      ? { top: -5, left: layout.tailOffset }
      : { bottom: -5, left: layout.tailOffset };

  const tailBorderClass =
    layout.tailSide === "left"
      ? "border-l border-b"
      : layout.tailSide === "right"
      ? "border-r border-t"
      : layout.tailSide === "top"
      ? "border-l border-t"
      : "border-r border-b";

  return (
    <>
      {/* Dimming spotlight mask */}
      <svg
        aria-hidden="true"
        className="fixed inset-0 z-[70] w-screen h-screen pointer-events-auto"
        viewBox={`0 0 ${viewport.w} ${viewport.h}`}
        preserveAspectRatio="none"
      >
        <defs>
          <mask id={maskId}>
            <rect
              x={0}
              y={0}
              width={viewport.w}
              height={viewport.h}
              fill="white"
            />
            {spot && (
              <motion.rect
                initial={false}
                animate={{
                  x: cutX,
                  y: cutY,
                  width: cutW,
                  height: cutH,
                }}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 320, damping: 32 }
                }
                rx={14}
                ry={14}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x={0}
          y={0}
          width={viewport.w}
          height={viewport.h}
          fill="rgba(10, 10, 9, 0.72)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Highlight ring around target */}
      {spot && (
        <motion.div
          aria-hidden="true"
          initial={false}
          animate={{
            top: cutY,
            left: cutX,
            width: cutW,
            height: cutH,
          }}
          transition={
            prefersReduced
              ? { duration: 0 }
              : { type: "spring", stiffness: 320, damping: 32 }
          }
          className="fixed z-[71] pointer-events-none rounded-[14px] border border-[var(--tc-ink)]/75"
          style={{
            boxShadow:
              "0 0 0 1px color-mix(in srgb, var(--tc-accent) 42%, transparent), 0 0 28px color-mix(in srgb, var(--tc-accent) 24%, transparent)",
          }}
        />
      )}

      {/* Compact floating speech bubble next to the pet */}
      <motion.div
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={descId}
        initial={false}
        animate={{
          top: layout.bubbleTop,
          left: layout.bubbleLeft,
        }}
        transition={
          prefersReduced
            ? { duration: 0 }
            : { type: "spring", stiffness: 260, damping: 26 }
        }
        className="fixed z-[75] rounded-[22px] bg-[color-mix(in_srgb,var(--tc-elevated)_96%,transparent)] backdrop-blur-md text-[var(--tc-ink)] border border-[var(--tc-hairline-strong)] shadow-[var(--tc-shadow)] px-4 py-3 tc-lower"
        style={{
          width: layout.bubbleWidth,
          maxWidth: "calc(100vw - 24px)",
        }}
      >
        {/* Organic speech-bubble pointer diamond aimed at the pet */}
        <span
          aria-hidden="true"
          className={cn(
            "absolute w-2.5 h-2.5 rotate-45 bg-[var(--tc-elevated)] border-[var(--tc-hairline-strong)]",
            tailBorderClass
          )}
          style={tailStyle}
        />

        <div className="space-y-2.5">
          <div className="space-y-0.5">
            <h2
              id={titleId}
              className="font-serif text-lg leading-tight text-[var(--tc-ink)]"
            >
              {content.title}
            </h2>
            <p
              id={descId}
              className="text-xs leading-relaxed text-[var(--tc-muted)]"
            >
              {content.body}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2.5 text-[11px] text-[var(--tc-slate)]">
              <span>
                {stepIdx + 1}/{steps.length}
              </span>
              <button
                type="button"
                onClick={() => finishTour("skip")}
                aria-label="skip tour"
                className="inline-flex items-center gap-0.5 hover:text-[var(--tc-ink)] cursor-pointer transition-colors"
              >
                <span>skip</span>
                <X className="w-2.5 h-2.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {!isFirst && (
                <button
                  type="button"
                  aria-label="previous step"
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="p-1.5 rounded-full hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
              )}

              {!isLast ? (
                <button
                  ref={primaryBtnRef}
                  type="button"
                  onClick={() =>
                    setStepIdx((i) => Math.min(steps.length - 1, i + 1))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 cursor-pointer transition-opacity"
                >
                  <span>next</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => finishTour("done")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-full hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer transition-colors"
                  >
                    <Check className="w-3 h-3" />
                    <span>done</span>
                  </button>
                  <button
                    ref={primaryBtnRef}
                    type="button"
                    onClick={() => finishTour("choose")}
                    className="inline-flex items-center gap-1 px-3 py-1 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 cursor-pointer transition-opacity"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>choose my pet</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Free-moving, unclipped random pet hopping from section to section */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{
          top: layout.petTop,
          left: layout.petLeft,
        }}
        transition={
          prefersReduced
            ? { duration: 0 }
            : { type: "spring", stiffness: 230, damping: 22 }
        }
        className="fixed z-[80] pointer-events-none"
      >
        <motion.div
          animate={
            prefersReduced
              ? undefined
              : hopping
              ? { y: -18 }
              : { y: 0 }
          }
          transition={{ type: "spring", stiffness: 360, damping: 18 }}
        >
          <PetSprite
            species={guidePet.species}
            pose={hopping && !prefersReduced ? "jumping" : currentStep.def.pose}
            facing={travelFacing ?? layout.petFacing}
            color={guidePet.color}
            emotion={currentStep.def.emotion}
            size={PET_SIZE}
          />
        </motion.div>
      </motion.div>
    </>
  );
}
