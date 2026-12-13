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

const TOUR_DONE_PREFIX = "tc-pet-tour-done-v1:";
const GUEST_PET_SESSION_KEY = "tc-guest-pet-v1";
const ALL_SPECIES: PetSpecies[] = ["cat", "bunny", "fox", "puppy", "bird"];

interface TourStepDef {
  id: string;
  selectors: string[];
  allowCenteredFallback?: boolean;
  pose: PetPose;
  emotion: PetEmotion | null;
  speech: string;
  getContent: (matchedSelector: string | null, pet: PetCompanion) => {
    title: string;
    body: string;
    hint?: string;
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

function buildTourSteps(): TourStepDef[] {
  return [
    {
      id: "welcome",
      selectors: ['[data-tour="home-greeting"]'],
      allowCenteredFallback: true,
      pose: "happy",
      emotion: "hi",
      speech: "welcome!",
      getContent: (_matched, pet) => ({
        title: `welcome — i'm ${pet.name}`,
        body: "your space is private and protected by post-quantum encryption. i'm one of the little roaming companions — let me show you what each part here does before you pick your own.",
        hint: "arrow keys navigate · esc closes anytime",
      }),
    },
    {
      id: "today",
      selectors: ['[data-tour="quick-capture"]', '[data-tour="empty-setup"]'],
      pose: "idle",
      emotion: "!",
      speech: "start right here",
      getContent: (matched) =>
        matched === '[data-tour="empty-setup"]'
          ? {
              title: "make it feel like yours",
              body: "add your name, a quiet line about this season, and pick a mood theme — midnight, warm paper, soft pastel, monochrome, or your own palette.",
              hint: "or load sample memories once to see a full world right away.",
            }
          : {
              title: "today's quick capture",
              body: "jot down a line from today or drop a 1-tap voicemail right onto today's date in your calendar — no setup required.",
              hint: "voicemails and notes pin straight to today.",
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
      speech: "your desk",
      getContent: () => ({
        title: "write a story or capsule",
        body: "compose like an editorial page — layer writing, photographs, voicemails, videos, and songs from spotify or apple music across 6 fonts.",
        hint: "save immediately as a daily journal, or seal it for a future unlock date.",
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
      speech: "every date",
      getContent: () => ({
        title: "your living calendar",
        body: "your entire year in one calm view — see daily notes, recorded voicemails, personal milestones, and upcoming capsule reveal dates together.",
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
      speech: "your vault",
      getContent: () => ({
        title: "capsules & archive",
        body: "browse drafts, daily journals, sealed capsules counting down, and opened keepsakes. sealed capsules stay cryptographically locked until their open date arrives.",
      }),
    },
    {
      id: "together",
      selectors: ['[data-tour="nav-together"]'],
      allowCenteredFallback: true,
      pose: "blushing",
      emotion: "♥",
      speech: "shared secrets",
      getContent: () => ({
        title: "together — shared envelopes",
        body: "invite a partner, friend, or family member into one shared capsule. each person writes and seals their own private envelope that only opens together on reveal day.",
      }),
    },
    {
      id: "reminders",
      selectors: ['[data-tour="nav-reminders"]'],
      pose: "idle",
      emotion: "!",
      speech: "when it's time",
      getContent: () => ({
        title: "quiet reminders",
        body: "check here when a sealed capsule reaches its unlock date, an invitation arrives, or someone seals their envelope in a shared capsule.",
      }),
    },
    {
      id: "profile",
      selectors: ['[data-tour="nav-profile"]', '[data-tour="mobile-profile"]'],
      pose: "idle",
      emotion: "♪",
      speech: "themes & vault",
      getContent: () => ({
        title: "you, themes & privacy",
        body: "tune your paper theme, film grain, default writing font, custom collections, or download a post-quantum signed export. you can replay this guide from here anytime.",
      }),
    },
    {
      id: "companions",
      selectors: ['[data-tour="nav-pets"]'],
      allowCenteredFallback: true,
      pose: "happy",
      emotion: "♥",
      speech: "pick yours!",
      getContent: (_matched, pet) => ({
        title: "and finally — choose your companions",
        body: `tap this paw icon anytime to adopt up to 6 tiny pets (cat, bunny, fox, puppy, or bird) and pick their coat colors. we walk along headlines, hang off edges, chat, and stir drama. i'm ${pet.name}, and i'll disappear now so you can choose your own!`,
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
    text: string;
  }>({ top: 120, left: 120, text: "see you around!" });
  const [hopping, setHopping] = useState(false);
  const [guidePet, setGuidePet] = useState<PetCompanion | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const primaryBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastReplayHandledRef = useRef(0);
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

      setGuidePet(chosenPet);
      setSteps(resolved);
      setStepIdx(0);
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      setPhase("active");
      setTourActive(true);
    },
    [allStepDefs, guestRandomPet, pathname, setTourActive, user]
  );

  // Clean timers on unmount
  useEffect(() => {
    return () => {
      if (farewellTimerRef.current) window.clearTimeout(farewellTimerRef.current);
      if (hopTimerRef.current) window.clearTimeout(hopTimerRef.current);
    };
  }, []);

  // Auto-start once per newly signed-in / registered user on Home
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

  // Stop tour cleanly if user signs out or navigates away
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

  // Scroll target into comfortable band & continuously measure spotlight rect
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
          (r.top < 84 || r.bottom > window.innerHeight - 100)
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

  // Hop animation on step transition & programmatic focus placement per Modern Web Guidance
  useEffect(() => {
    if (phase !== "active") return;
    const startHop = window.setTimeout(() => {
      setHopping(true);
      primaryBtnRef.current?.focus({ preventScroll: true });
    }, 20);
    if (hopTimerRef.current) window.clearTimeout(hopTimerRef.current);
    hopTimerRef.current = window.setTimeout(() => {
      setHopping(false);
    }, 340);
    return () => {
      window.clearTimeout(startHop);
    };
  }, [phase, stepIdx]);

  // Progressive enhancement: attach native popover="manual" when supported
  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const supportsPopover =
      typeof HTMLElement !== "undefined" &&
      Object.hasOwn(HTMLElement.prototype, "popover");
    if (!supportsPopover) return;

    if (phase === "active") {
      el.setAttribute("popover", "manual");
      try {
        if (!el.matches(":popover-open")) {
          el.showPopover();
        }
      } catch {
        // Ignore if browser rejects showPopover mid-transition
      }
      return () => {
        try {
          if (el.matches(":popover-open")) {
            el.hidePopover();
          }
        } catch {
          // Ignore
        }
      };
    }
  }, [phase]);

  const cardWidth = Math.min(350, Math.max(280, viewport.w - 24));
  const cardPosition = useMemo(() => {
    const vw = viewport.w;
    const vh = viewport.h;
    const estHeight = 258;
    const pad = 12;

    if (!spot) {
      return {
        top: Math.max(76, Math.round((vh - estHeight) / 2)),
        left: Math.max(pad, Math.round((vw - cardWidth) / 2)),
      };
    }

    const preferredLeft =
      spot.left + spot.width / 2 - cardWidth / 2;
    const left = Math.max(pad, Math.min(vw - cardWidth - pad, preferredLeft));

    const spaceBelow = vh - (spot.top + spot.height + 16);
    const spaceAbove = spot.top - 16;

    let top: number;
    if (spaceBelow >= estHeight) {
      top = spot.top + spot.height + 18;
    } else if (spaceAbove >= estHeight) {
      top = spot.top - estHeight - 18;
    } else if (spaceBelow >= spaceAbove) {
      top = Math.min(vh - estHeight - pad, spot.top + spot.height + 14);
    } else {
      top = Math.max(68, spot.top - estHeight - 14);
    }
    top = Math.max(68, Math.min(vh - estHeight - pad, Math.round(top)));

    return { top, left: Math.round(left) };
  }, [spot, viewport, cardWidth]);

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
        top: Math.max(62, cardPosition.top - 14),
        left: Math.min(viewport.w - 92, cardPosition.left + 14),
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
      cardPosition.top,
      cardPosition.left,
      viewport.w,
    ]
  );

  // Keyboard shortcuts during tour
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
          animate={{ opacity: 0, y: -22, scale: 0.72 }}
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
            color={guidePet.color}
            emotion="♥"
            speech={farewellPoint.text}
            speechTone="love"
            size={46}
          />
        </motion.div>
      </div>
    );
  }

  if (!currentStep) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === steps.length - 1;
  const matched =
    findMatchingSelector(currentStep.def.selectors) ?? currentStep.matchedSelector;
  const content = currentStep.def.getContent(matched, guidePet);

  const cutX = spot ? Math.max(4, spot.left - 8) : 0;
  const cutY = spot ? Math.max(4, spot.top - 8) : 0;
  const cutW = spot ? spot.width + 16 : 0;
  const cutH = spot ? spot.height + 16 : 0;

  return (
    <>
      {/* Dimming spotlight mask overlay */}
      <svg
        aria-hidden="true"
        className="fixed inset-0 z-[70] w-screen h-screen pointer-events-auto"
        viewBox={`0 0 ${viewport.w} ${viewport.h}`}
        preserveAspectRatio="none"
      >
        <defs>
          <mask id={maskId}>
            <rect x={0} y={0} width={viewport.w} height={viewport.h} fill="white" />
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

      {/* Highlight ring around active target */}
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

      {/* Persistent non-modal guide popover */}
      <div
        ref={popoverRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="fixed z-[75] rounded-2xl bg-[var(--tc-elevated)] text-[var(--tc-ink)] border border-[var(--tc-hairline-strong)] shadow-[var(--tc-shadow)] p-5 tc-lower"
        style={{
          position: "fixed",
          inset: "auto",
          margin: 0,
          width: cardWidth,
          maxWidth: "calc(100vw - 24px)",
          top: cardPosition.top,
          left: cardPosition.left,
          display: "block",
        }}
      >
        {/* Perched animated random guide pet */}
        <motion.div
          aria-hidden="true"
          animate={
            prefersReduced
              ? undefined
              : hopping
              ? { y: -7 }
              : { y: 0 }
          }
          transition={{ type: "spring", stiffness: 380, damping: 20 }}
          className="absolute -top-9 left-4 pointer-events-none"
        >
          <PetSprite
            species={guidePet.species}
            pose={hopping && !prefersReduced ? "jumping" : currentStep.def.pose}
            color={guidePet.color}
            emotion={currentStep.def.emotion}
            speech={currentStep.def.speech}
            speechTone={isLast ? "love" : "neutral"}
            size={46}
          />
        </motion.div>

        <div className="space-y-3.5 pt-1">
          {/* Top header bar */}
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--tc-muted)]">
            <span>
              {guidePet.name} · {guidePet.species} guide
            </span>
            <div className="flex items-center gap-3">
              <span>
                {stepIdx + 1} / {steps.length}
              </span>
              <button
                type="button"
                onClick={() => finishTour("skip")}
                aria-label="skip tour"
                className="inline-flex items-center gap-1 hover:text-[var(--tc-ink)] cursor-pointer transition-colors"
              >
                <span>skip</span>
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Step title & explanation */}
          <div className="space-y-1.5">
            <h2
              id={titleId}
              className="font-serif text-xl leading-snug text-[var(--tc-ink)]"
            >
              {content.title}
            </h2>
            <p
              id={descId}
              className="text-xs leading-relaxed text-[var(--tc-muted)]"
            >
              {content.body}
            </p>
            {content.hint && (
              <p className="text-[11px] text-[var(--tc-slate)] pt-0.5">
                {content.hint}
              </p>
            )}
          </div>

          {/* Step indicators + Navigation buttons */}
          <div className="pt-2 hairline-t flex items-center justify-between gap-2">
            <div className="flex items-center gap-1" aria-label="tour steps">
              {steps.map((s, idx) => (
                <button
                  key={s.def.id}
                  type="button"
                  aria-label={`go to step ${idx + 1}: ${s.def.id}`}
                  onClick={() => setStepIdx(idx)}
                  className={cn(
                    "h-1.5 rounded-full transition-all cursor-pointer",
                    idx === stepIdx
                      ? "w-4 bg-[var(--tc-ink)]"
                      : "w-1.5 bg-[var(--tc-hairline-strong)] hover:bg-[var(--tc-muted)]"
                  )}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-full hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>back</span>
                </button>
              )}

              {!isLast ? (
                <button
                  ref={primaryBtnRef}
                  type="button"
                  onClick={() =>
                    setStepIdx((i) => Math.min(steps.length - 1, i + 1))
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 cursor-pointer transition-opacity"
                >
                  <span>next</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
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
                    className="inline-flex items-center gap-1 px-3.5 py-1 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 cursor-pointer transition-opacity"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>choose my pet</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
