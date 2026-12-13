"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { PetCompanion } from "@/lib/types";
import {
  applyBondInteraction,
  deriveRelationshipStage,
  getPairKey,
  pickPetInteraction,
  pickWitnessReaction,
  type PetBond,
  type PetDramaEvent,
  type PetInteractionKind,
} from "@/lib/pets/pet-social";
import { usePets } from "./pet-context";
import {
  PetSprite,
  type PetEmotion,
  type PetPose,
  type PetSpeechTone,
} from "./pet-sprite";

const PET_SIZE = 34;
const PET_HALF = PET_SIZE / 2;

interface Ledge {
  id: string;
  left: number;
  right: number;
  y: number;
  radiusTL: number;
  radiusTR: number;
  isText: boolean;
  isFloor?: boolean;
}

type BehaviorMode =
  | "walk"
  | "idle"
  | "sleep"
  | "jump"
  | "fall"
  | "hang"
  | "dangle"
  | "happy"
  | "talk"
  | "fight";

interface PetPhysicsState {
  id: string;
  x: number; // center x in viewport
  y: number; // feet y in viewport (or paw grip y when hanging/dangling)
  vx: number;
  vy: number;
  facing: 1 | -1;
  mode: BehaviorMode;
  pose: PetPose;
  modeRemaining: number;
  walkFrame: number;
  frameClock: number;
  swingPhase: number;
  swingDeg: number;
  emotion: PetEmotion | null;
  emotionRemaining: number;
  speech: string | null;
  speechTone: PetSpeechTone;
  socialPartnerId: string | null;
  socialPhase: "lead" | "reply" | null;
  socialReplyLine: string | null;
  socialReplyPose: PetPose | null;
  socialReplyTone: PetSpeechTone;
  socialReactPose: PetPose | null;
  socialKind: PetInteractionKind | null;
  socialStageAfter: PetBond["stage"] | null;
  socialWasNewCouple: boolean;
  socialTimer: number;
  ledgeId: string | null;
  hangSide: "left" | "right";
  hangStartX: number;
  hangStartY: number;
  jumpProgress: number;
  jumpDuration: number;
  jumpFromX: number;
  jumpFromY: number;
  jumpCtrlX: number;
  jumpCtrlY: number;
  jumpToX: number;
  jumpToY: number;
  jumpTargetLedgeId: string | null;
  greetCooldown: number;
}

interface PetRenderSnapshot {
  id: string;
  pet: PetCompanion;
  x: number;
  y: number;
  facing: 1 | -1;
  pose: PetPose;
  walkFrame: number;
  swingDeg: number;
  emotion: PetEmotion | null;
  speech: string | null;
  speechTone: PetSpeechTone;
}

const SPECIES_SPEED: Record<PetCompanion["species"], number> = {
  cat: 42,
  bunny: 48,
  fox: 56,
  puppy: 50,
  bird: 54,
};

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

function getFloorY(vh: number, vw: number) {
  // Keep clear of mobile bottom bar on compact viewports
  return vw < 768 ? Math.max(120, vh - 66) : Math.max(120, vh - 14);
}

/**
 * Computes how much a curved/rounded top corner dips down as a pet approaches
 * the left or right edge of an element (`borderRadius` follow-along).
 */
function curveSurfaceY(ledge: Ledge, centerX: number): number {
  if (ledge.isFloor) return ledge.y;
  const maxWidth = ledge.right - ledge.left;
  const maxR = Math.min(maxWidth / 2, 48);
  const rL = Math.min(ledge.radiusTL, maxR);
  const rR = Math.min(ledge.radiusTR, maxR);

  if (rL > 4 && centerX < ledge.left + rL) {
    const dx = ledge.left + rL - centerX;
    const sq = Math.max(0, rL * rL - dx * dx);
    return ledge.y + (rL - Math.sqrt(sq)) * 0.85;
  }
  if (rR > 4 && centerX > ledge.right - rR) {
    const dx = centerX - (ledge.right - rR);
    const sq = Math.max(0, rR * rR - dx * dx);
    return ledge.y + (rR - Math.sqrt(sq)) * 0.85;
  }
  return ledge.y;
}

function scanViewportLedges(): Ledge[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const floorY = getFloorY(vh, vw);
  const ledges: Ledge[] = [];

  const selector = [
    "[data-pet-ledge]",
    "header",
    "h1",
    "h2",
    "h3",
    "p",
    "figure",
    "img",
    "blockquote",
    ".hairline-b",
    "a[href]",
    "button",
  ].join(",");

  const nodes = document.querySelectorAll<HTMLElement>(selector);
  const maxScan = Math.min(nodes.length, 140);

  for (let i = 0; i < maxScan; i++) {
    const el = nodes[i];
    if (el.closest("[data-pet-stage='true']")) continue;
    if (el.closest("[role='dialog']") && !el.closest("main")) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 36 || rect.height < 10) continue;
    if (rect.top < 30 || rect.top > floorY - 26) continue;
    if (rect.right < 16 || rect.left > vw - 16) continue;

    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      continue;
    }

    const left = clamp(rect.left + 4, 18, vw - 40);
    const right = clamp(rect.right - 4, left + 20, vw - 18);
    if (right - left < 28) continue;

    // For header or hairline-b, pets perch nicely on top/bottom line
    const tag = el.tagName.toLowerCase();
    const isHairline = el.classList.contains("hairline-b");
    const perchY = isHairline
      ? clamp(rect.bottom, 42, floorY - 24)
      : tag === "header"
      ? clamp(rect.bottom, 44, 96)
      : clamp(rect.top, 42, floorY - 24);

    // Avoid duplicating nearly identical ledges stacked at same position
    const duplicate = ledges.some(
      (l) =>
        Math.abs(l.y - perchY) < 10 &&
        Math.abs(l.left - left) < 28 &&
        Math.abs(l.right - right) < 28
    );
    if (duplicate) continue;

    const radiusTL = parseFloat(style.borderTopLeftRadius) || 0;
    const radiusTR = parseFloat(style.borderTopRightRadius) || 0;
    const isText = tag === "h1" || tag === "h2" || tag === "h3" || tag === "p" || tag === "blockquote";

    ledges.push({
      id: `l-${i}-${Math.round(perchY)}-${Math.round(left)}`,
      left,
      right,
      y: perchY,
      radiusTL: isHairline ? 0 : radiusTL,
      radiusTR: isHairline ? 0 : radiusTR,
      isText,
    });
  }

  ledges.push({
    id: "floor",
    left: 16,
    right: Math.max(120, vw - 16),
    y: floorY,
    radiusTL: 0,
    radiusTR: 0,
    isText: false,
    isFloor: true,
  });

  return ledges;
}

function pickInitialState(pet: PetCompanion, index: number, ledges: Ledge[]): PetPhysicsState {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const floorY = getFloorY(vh, vw);
  const nonFloor = ledges.filter((l) => !l.isFloor && l.right - l.left > 70);
  const chosen =
    nonFloor.length > 0
      ? nonFloor[(index * 2 + 1) % nonFloor.length]
      : ledges[ledges.length - 1];

  const startX = clamp(
    chosen.left + (chosen.right - chosen.left) * (0.25 + ((index * 0.23) % 0.55)),
    PET_HALF + 8,
    vw - PET_HALF - 8
  );

  return {
    id: pet.id,
    x: startX,
    y: Math.max(36, chosen.y - 70 - index * 22), // gentle drop-in on mount!
    vx: (index % 2 === 0 ? 1 : -1) * 18,
    vy: 0,
    facing: index % 2 === 0 ? 1 : -1,
    mode: "fall",
    pose: "falling",
    modeRemaining: 1.5,
    walkFrame: 0,
    frameClock: 0,
    swingPhase: index * 1.1,
    swingDeg: 0,
    emotion: "hi",
    emotionRemaining: 1.8,
    speech: null,
    speechTone: "neutral",
    socialPartnerId: null,
    socialPhase: null,
    socialReplyLine: null,
    socialReplyPose: null,
    socialReplyTone: "neutral",
    socialReactPose: null,
    socialKind: null,
    socialStageAfter: null,
    socialWasNewCouple: false,
    socialTimer: 0,
    ledgeId: null,
    hangSide: "right",
    hangStartX: startX,
    hangStartY: floorY,
    jumpProgress: 0,
    jumpDuration: 0.65,
    jumpFromX: startX,
    jumpFromY: chosen.y,
    jumpCtrlX: startX,
    jumpCtrlY: chosen.y,
    jumpToX: startX,
    jumpToY: chosen.y,
    jumpTargetLedgeId: null,
    greetCooldown: 2.5,
  };
}

export function RoamingPetsStage() {
  const {
    pets,
    petsEnabled,
    bonds,
    gatherNonce,
    dramaNonce,
    tourActive,
    recordBondUpdate,
    applyExternalBondUpdates,
    addDramaEvent,
  } = usePets();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [snapshots, setSnapshots] = useState<PetRenderSnapshot[]>([]);

  const statesRef = useRef<Map<string, PetPhysicsState>>(new Map());
  const lastColorsRef = useRef<Map<string, string>>(new Map());
  const bondsRef = useRef<Map<string, PetBond>>(new Map());
  const recordBondUpdateRef = useRef(recordBondUpdate);
  const applyExternalBondUpdatesRef = useRef(applyExternalBondUpdates);
  const addDramaEventRef = useRef(addDramaEvent);
  const forceDramaRef = useRef(false);
  const ledgesRef = useRef<Ledge[]>([]);

  useEffect(() => {
    recordBondUpdateRef.current = recordBondUpdate;
    applyExternalBondUpdatesRef.current = applyExternalBondUpdates;
    addDramaEventRef.current = addDramaEvent;
  }, [recordBondUpdate, applyExternalBondUpdates, addDramaEvent]);

  useEffect(() => {
    const next = new Map<string, PetBond>();
    for (const b of bonds) {
      next.set(b.pairKey, b);
    }
    bondsRef.current = next;
  }, [bonds]);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });
  const dragRef = useRef<{
    petId: string;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    lastX: number;
    moved: boolean;
  } | null>(null);

  const activePets = useMemo(
    () => (petsEnabled ? pets.filter((p) => p.enabled) : []),
    [pets, petsEnabled]
  );

  // Strict client mount + reduced-motion detection (React 19 async safe)
  useEffect(() => {
    let cancelled = false;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      if (!cancelled) setReducedMotion(mq.matches);
    };
    Promise.resolve().then(() => {
      if (cancelled) return;
      setMounted(true);
      setReducedMotion(mq.matches);
    });
    mq.addEventListener("change", onChange);
    return () => {
      cancelled = true;
      mq.removeEventListener("change", onChange);
    };
  }, []);

  // Track pointer position subtly for curiosity & dragging
  useEffect(() => {
    if (!mounted) return;
    const onMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
      const drag = dragRef.current;
      if (!drag) return;
      const st = statesRef.current.get(drag.petId);
      if (!st) return;

      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.moved && dist > 5) {
        drag.moved = true;
        if (st.socialPartnerId) {
          const partner = statesRef.current.get(st.socialPartnerId);
          if (partner && partner.socialPartnerId === st.id) {
            partner.speech = null;
            partner.socialPartnerId = null;
            partner.socialPhase = null;
            partner.socialReplyLine = null;
            partner.socialTimer = 0;
            partner.swingDeg = 0;
            if (partner.mode === "talk" || partner.mode === "fight") {
              partner.mode = "idle";
              partner.pose = "idle";
              partner.modeRemaining = 0.8;
            }
          }
        }
        st.speech = null;
        st.socialPartnerId = null;
        st.socialPhase = null;
        st.socialReplyLine = null;
        st.socialTimer = 0;
        st.mode = "dangle";
        st.pose = "dangling";
        st.ledgeId = null;
        st.emotion = "!";
        st.emotionRemaining = 0.9;
      }

      if (drag.moved) {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const nextX = clamp(e.clientX - drag.offsetX, PET_HALF, vw - PET_HALF);
        const nextY = clamp(e.clientY - drag.offsetY, PET_SIZE, vh - 12);
        const dx = nextX - drag.lastX;
        drag.lastX = nextX;
        st.x = nextX;
        st.y = nextY;
        st.vx = clamp(dx * 32, -260, 260);
        st.facing = dx > 1 ? 1 : dx < -1 ? -1 : st.facing;
        st.swingDeg = clamp(-dx * 2.4, -28, 28);
      }
    };

    const onUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      const st = statesRef.current.get(drag.petId);
      dragRef.current = null;
      if (!st) return;

      if (!drag.moved) {
        // Gentle click / pat reaction
        const reactions: PetEmotion[] = ["♥", "purr", "♪", "♥"];
        st.emotion = reactions[Math.floor(Math.random() * reactions.length)];
        st.emotionRemaining = 1.6;
        if (!reducedMotion && st.mode !== "hang") {
          st.mode = "happy";
          st.pose = "happy";
          st.modeRemaining = 1.2;
          st.vy = -120;
        }
      } else {
        // Release drop from dangling
        st.mode = "fall";
        st.pose = "falling";
        st.vy = 20;
        st.swingDeg = 0;
        st.ledgeId = null;
        st.emotion = null;
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [mounted, reducedMotion]);

  // Gather / drop burst when user clicks gather or switches pages
  useEffect(() => {
    if (!mounted || gatherNonce === 0) return;
    const vw = window.innerWidth;
    let i = 0;
    statesRef.current.forEach((st) => {
      st.speech = null;
      st.socialPartnerId = null;
      st.socialPhase = null;
      st.socialReplyLine = null;
      st.socialTimer = 0;
      st.x = clamp(vw * 0.28 + i * 56, 36, vw - 36);
      st.y = 48;
      st.vx = (i % 2 === 0 ? 1 : -1) * 45;
      st.vy = 0;
      st.mode = "fall";
      st.pose = "falling";
      st.ledgeId = null;
      st.emotion = "!";
      st.emotionRemaining = 1.2;
      i++;
    });
  }, [mounted, gatherNonce]);

  // Stir up immediate pet drama when user clicks "stir drama"
  useEffect(() => {
    if (!mounted || dramaNonce === 0 || activePets.length < 2) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const floorY = getFloorY(vh, vw);
    const wideLedges = ledgesRef.current.filter(
      (l) => !l.isFloor && l.right - l.left > 140 && l.y > 70 && l.y < floorY - 30
    );
    const chosenLedge =
      wideLedges.length > 0
        ? wideLedges[Math.floor(Math.random() * wideLedges.length)]
        : null;
    const anchorY = chosenLedge ? chosenLedge.y : floorY;
    const anchorLedgeId = chosenLedge ? chosenLedge.id : "floor";
    const centerX = chosenLedge
      ? clamp((chosenLedge.left + chosenLedge.right) / 2, 70, vw - 70)
      : clamp(vw * 0.5, 90, vw - 90);

    // Shuffle awake pets to pick a fresh pair + optional witness
    const shuffled = [...activePets].sort(() => Math.random() - 0.5);
    const [pA, pB, pC] = shuffled;
    const stA = statesRef.current.get(pA.id);
    const stB = statesRef.current.get(pB.id);
    if (!stA || !stB) return;

    const resetForEncounter = (
      s: PetPhysicsState,
      x: number,
      facing: 1 | -1
    ) => {
      s.speech = null;
      s.socialPartnerId = null;
      s.socialPhase = null;
      s.socialReplyLine = null;
      s.socialTimer = 0;
      s.swingDeg = 0;
      s.vx = 0;
      s.vy = 0;
      s.x = clamp(x, PET_HALF + 8, vw - PET_HALF - 8);
      s.y = anchorY;
      s.ledgeId = anchorLedgeId;
      s.facing = facing;
      s.mode = "idle";
      s.pose = "idle";
      s.modeRemaining = 1.2;
      s.greetCooldown = 0;
    };

    resetForEncounter(stA, centerX - 20, 1);
    resetForEncounter(stB, centerX + 20, -1);

    if (pC) {
      const stC = statesRef.current.get(pC.id);
      if (stC) {
        resetForEncounter(stC, centerX - 78, 1);
        // Slightly delay witness greetCooldown so A & B interact first while C watches!
        stC.greetCooldown = 4.0;
      }
    }

    forceDramaRef.current = true;
  }, [mounted, dramaNonce, activePets]);

  // Rescan DOM ledges cleanly on route change, scroll, resize
  useEffect(() => {
    if (!mounted || tourActive || activePets.length === 0) return;
    const rescan = () => {
      ledgesRef.current = scanViewportLedges();
    };
    const timer = window.setTimeout(rescan, 180);
    window.addEventListener("scroll", rescan, { passive: true });
    window.addEventListener("resize", rescan, { passive: true });
    const interval = window.setInterval(rescan, 900);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", rescan);
      window.removeEventListener("resize", rescan);
      window.clearInterval(interval);
    };
  }, [mounted, tourActive, pathname, activePets.length]);

  // Main physics & animation loop
  useEffect(() => {
    if (!mounted || tourActive || activePets.length === 0) {
      Promise.resolve().then(() => setSnapshots([]));
      return;
    }

    ledgesRef.current = scanViewportLedges();

    // Sync state map with currently enabled pets
    const activeIds = new Set(activePets.map((p) => p.id));
    statesRef.current.forEach((_, id) => {
      if (!activeIds.has(id)) {
        statesRef.current.delete(id);
        lastColorsRef.current.delete(id);
      }
    });
    activePets.forEach((pet, idx) => {
      const existing = statesRef.current.get(pet.id);
      if (!existing) {
        statesRef.current.set(pet.id, pickInitialState(pet, idx, ledgesRef.current));
        lastColorsRef.current.set(pet.id, pet.color);
      } else {
        const prevColor = lastColorsRef.current.get(pet.id);
        if (prevColor && prevColor !== pet.color) {
          existing.emotion = "♥";
          existing.emotionRemaining = 1.4;
          if (!reducedMotion && existing.mode !== "dangle" && existing.mode !== "hang") {
            existing.mode = "happy";
            existing.pose = "happy";
            existing.modeRemaining = 0.9;
          }
          lastColorsRef.current.set(pet.id, pet.color);
        }
      }
    });

    if (reducedMotion) {
      Promise.resolve().then(() => {
        const vw = window.innerWidth;
        const floorY = getFloorY(window.innerHeight, vw);
        const list: PetRenderSnapshot[] = activePets.map((pet, idx) => {
          const st = statesRef.current.get(pet.id);
          return {
            id: pet.id,
            pet,
            x: st ? st.x : clamp(vw - 80 - idx * 46, 28, vw - 28),
            y: floorY,
            facing: -1,
            pose: "sitting",
            walkFrame: 0,
            swingDeg: 0,
            emotion: st?.emotion ?? null,
            speech: null,
            speechTone: "neutral",
          };
        });
        setSnapshots(list);
      });
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let renderAccum = 0;

    const clearSocialState = (s: PetPhysicsState) => {
      s.speech = null;
      s.socialPartnerId = null;
      s.socialPhase = null;
      s.socialReplyLine = null;
      s.socialReplyPose = null;
      s.socialReactPose = null;
      s.socialKind = null;
      s.socialStageAfter = null;
      s.socialWasNewCouple = false;
      s.socialTimer = 0;
    };

    const chooseNextBehavior = (st: PetPhysicsState, pet: PetCompanion, ledges: Ledge[]) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const floorY = getFloorY(vh, vw);
      const currentLedge = ledges.find((l) => l.id === st.ledgeId) ?? ledges[ledges.length - 1];

      // Couples & crushes subtly gravitate toward their partner on screen
      let partnerState: PetPhysicsState | null = null;
      if (activePets.length > 1) {
        for (const otherPet of activePets) {
          if (otherPet.id === pet.id) continue;
          const bond = bondsRef.current.get(getPairKey(pet.id, otherPet.id));
          if (bond && (bond.stage === "couple" || bond.stage === "crushing")) {
            const candidate = statesRef.current.get(otherPet.id);
            if (candidate && candidate.mode !== "dangle") {
              partnerState = candidate;
              break;
            }
          }
        }
      }

      if (
        partnerState &&
        Math.hypot(partnerState.x - st.x, partnerState.y - st.y) > 85 &&
        Math.random() < 0.34
      ) {
        if (Math.abs(partnerState.y - st.y) < 26) {
          const dir: 1 | -1 = partnerState.x >= st.x ? 1 : -1;
          st.facing = dir;
          st.vx = dir * SPECIES_SPEED[pet.species];
          st.mode = "walk";
          st.pose = "walking";
          st.modeRemaining = 1.8;
          return;
        }
        const partnerLedge = partnerState.ledgeId
          ? ledges.find((l) => l.id === partnerState.ledgeId)
          : null;
        if (
          partnerLedge &&
          partnerLedge.id !== currentLedge?.id &&
          Math.hypot(partnerState.x - st.x, partnerState.y - st.y) < 360
        ) {
          const destX = clamp(
            partnerState.x + (partnerState.x >= st.x ? -26 : 26),
            partnerLedge.left + 8,
            partnerLedge.right - 8
          );
          const destY = curveSurfaceY(partnerLedge, destX);
          st.mode = "jump";
          st.pose = "jumping";
          st.ledgeId = null;
          st.jumpProgress = 0;
          st.jumpDuration = clamp(
            0.46 + Math.hypot(destX - st.x, destY - st.y) / 480,
            0.42,
            0.92
          );
          st.jumpFromX = st.x;
          st.jumpFromY = st.y;
          st.jumpToX = destX;
          st.jumpToY = destY;
          st.jumpCtrlX = (st.x + destX) / 2;
          st.jumpCtrlY = Math.max(38, Math.min(st.y, destY) - 46);
          st.jumpTargetLedgeId = partnerLedge.id;
          st.facing = destX >= st.x ? 1 : -1;
          st.emotion = "♥";
          st.emotionRemaining = 0.8;
          return;
        }
      }

      const roll = Math.random();

      // Jump to another curved target ledge / headline / paragraph / card
      if (roll < 0.28) {
        const candidates = ledges.filter(
          (l) =>
            l.id !== currentLedge?.id &&
            l.right - l.left > 48 &&
            Math.abs(l.y - st.y) < 260 &&
            Math.hypot((l.left + l.right) / 2 - st.x, l.y - st.y) < 340
        );
        if (candidates.length > 0) {
          const target = candidates[Math.floor(Math.random() * candidates.length)];
          const destX = clamp(
            target.left + 14 + Math.random() * Math.max(10, target.right - target.left - 28),
            PET_HALF + 8,
            vw - PET_HALF - 8
          );
          const destY = curveSurfaceY(target, destX);
          const peakY = Math.min(st.y, destY) - (38 + Math.random() * 42);
          st.mode = "jump";
          st.pose = "jumping";
          st.ledgeId = null;
          st.jumpProgress = 0;
          st.jumpDuration = clamp(0.45 + Math.hypot(destX - st.x, destY - st.y) / 480, 0.42, 0.92);
          st.jumpFromX = st.x;
          st.jumpFromY = st.y;
          st.jumpToX = destX;
          st.jumpToY = destY;
          st.jumpCtrlX = (st.x + destX) / 2;
          st.jumpCtrlY = Math.max(38, peakY);
          st.jumpTargetLedgeId = target.id;
          st.facing = destX >= st.x ? 1 : -1;
          if (pet.species === "bunny" || Math.random() < 0.25) {
            st.emotion = pet.species === "bird" ? "♪" : "!";
            st.emotionRemaining = 0.7;
          }
          return;
        }
      }

      if (roll < 0.44) {
        st.mode = "idle";
        st.pose = Math.random() < 0.5 ? "sitting" : "idle";
        st.modeRemaining = 1.4 + Math.random() * 2.2;
        st.vx = 0;
        if (Math.random() < 0.28) {
          st.emotion = Math.random() < 0.5 ? "?" : "♪";
          st.emotionRemaining = 1.2;
        }
        return;
      }

      if (roll < 0.54 && st.y <= floorY + 2) {
        st.mode = "sleep";
        st.pose = "sleeping";
        st.modeRemaining = 3.0 + Math.random() * 3.5;
        st.vx = 0;
        st.emotion = "z";
        st.emotionRemaining = 2.6;
        return;
      }

      // Walk along current ledge (or floor)
      const speed = SPECIES_SPEED[pet.species] * (0.88 + Math.random() * 0.28);
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      st.facing = dir;
      st.vx = dir * speed;
      st.mode = "walk";
      st.pose = "walking";
      st.modeRemaining = 1.6 + Math.random() * 2.6;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const floorY = getFloorY(vh, vw);
      const ledges = ledgesRef.current.length > 0 ? ledgesRef.current : scanViewportLedges();

      for (const pet of activePets) {
        const st = statesRef.current.get(pet.id);
        if (!st) continue;

        // Tick timers
        st.frameClock += dt;
        if (st.frameClock >= (st.mode === "walk" ? 0.14 : 0.26)) {
          st.frameClock = 0;
          st.walkFrame = (st.walkFrame + 1) % 4;
        }
        if (st.emotionRemaining > 0) {
          st.emotionRemaining -= dt;
          if (st.emotionRemaining <= 0) st.emotion = null;
        }
        if (st.greetCooldown > 0) st.greetCooldown -= dt;

        // Dangling under mouse drag is updated directly in pointermove
        if (st.mode === "dangle") continue;

        if (st.mode === "fight") {
          st.socialTimer += dt;
          st.swingDeg = Math.sin(st.socialTimer * 28) * 11;
          if (st.socialPhase === "reply" && st.socialTimer >= 1.35 && st.socialReplyLine) {
            st.speech = st.socialReplyLine;
            st.speechTone = "fight";
            st.pose = "grumpy";
            st.socialReplyLine = null;
          }
          if (st.socialTimer >= 2.9) {
            const awayDir = -st.facing;
            clearSocialState(st);
            st.swingDeg = 0;
            st.mode = "fall";
            st.pose = "falling";
            st.ledgeId = null;
            st.vx = awayDir * 85;
            st.vy = -110;
          }
          continue;
        }

        if (st.mode === "talk") {
          st.socialTimer += dt;
          st.swingDeg = 0;
          if (st.socialTimer >= 1.8) {
            if (st.socialPhase === "reply" && st.socialReplyLine) {
              st.speech = st.socialReplyLine;
              st.speechTone = st.socialReplyTone;
              st.pose = st.socialReplyPose ?? "happy";
              st.socialReplyLine = null;
            } else if (st.socialPhase === "lead" && st.speech) {
              st.speech = null;
              st.pose = st.socialReactPose ?? "idle";
              if (
                st.socialKind === "flirt" ||
                st.socialKind === "couple" ||
                st.socialKind === "makeup" ||
                st.socialWasNewCouple
              ) {
                st.emotion = "♥";
                st.emotionRemaining = 1.4;
              }
            }
          }
          if (st.socialTimer >= 3.6) {
            const wasCouple = st.socialStageAfter === "couple";
            clearSocialState(st);
            if (wasCouple && Math.random() < 0.38) {
              st.mode = "sleep";
              st.pose = "sleeping";
              st.vx = 0;
              st.modeRemaining = 3.4;
              st.emotion = "♥";
              st.emotionRemaining = 1.5;
            } else {
              st.mode = "walk";
              st.pose = "walking";
              st.vx = st.facing * SPECIES_SPEED[pet.species];
              st.modeRemaining = 1.8 + Math.random() * 1.4;
            }
          }
          continue;
        }

        if (st.mode === "happy") {
          st.modeRemaining -= dt;
          if (st.vy !== 0) {
            st.vy += 640 * dt;
            st.y += st.vy * dt;
            if (st.y >= floorY) {
              st.y = floorY;
              st.vy = 0;
            }
          }
          if (st.modeRemaining <= 0) {
            st.mode = "walk";
            st.pose = "walking";
            st.vx = st.facing * SPECIES_SPEED[pet.species];
            st.modeRemaining = 2;
          }
          continue;
        }

        if (st.mode === "jump") {
          st.jumpProgress += dt / st.jumpDuration;
          const t = Math.min(1, st.jumpProgress);
          const u = 1 - t;
          // Quadratic Bezier curved arc!
          const nextX =
            u * u * st.jumpFromX + 2 * u * t * st.jumpCtrlX + t * t * st.jumpToX;
          const nextY =
            u * u * st.jumpFromY + 2 * u * t * st.jumpCtrlY + t * t * st.jumpToY;
          const dxdt = 2 * u * (st.jumpCtrlX - st.jumpFromX) + 2 * t * (st.jumpToX - st.jumpCtrlX);
          const dydt = 2 * u * (st.jumpCtrlY - st.jumpFromY) + 2 * t * (st.jumpToY - st.jumpCtrlY);

          st.x = clamp(nextX, PET_HALF + 4, vw - PET_HALF - 4);
          st.y = clamp(nextY, 34, floorY);
          // Tilt subtly into jump curve
          st.swingDeg = clamp((Math.atan2(dydt, Math.abs(dxdt) + 1) * 180) / Math.PI * 0.25 * st.facing, -14, 14);
          st.pose = dydt > 10 ? "falling" : "jumping";

          if (t >= 1) {
            st.swingDeg = 0;
            st.ledgeId = st.jumpTargetLedgeId;
            st.mode = "idle";
            st.pose = "idle";
            st.modeRemaining = 0.7 + Math.random() * 1.1;
          }
          continue;
        }

        if (st.mode === "hang") {
          st.modeRemaining -= dt;
          st.swingPhase += dt * 3.1;
          st.swingDeg = Math.sin(st.swingPhase) * 9.5;
          // Stay attached if the ledge moved slightly on scroll
          const ledge = ledges.find((l) => l.id === st.ledgeId);
          if (ledge) {
            st.hangStartX = st.hangSide === "left" ? ledge.left + 2 : ledge.right - 2;
            st.hangStartY = ledge.y;
          }
          st.x = st.hangStartX;
          st.y = st.hangStartY + PET_SIZE - 4;

          if (st.modeRemaining <= 0) {
            st.swingDeg = 0;
            if (ledge && Math.random() < 0.5) {
              // Climb back onto the ledge!
              st.mode = "walk";
              st.pose = "walking";
              st.x = st.hangSide === "left" ? ledge.left + 12 : ledge.right - 12;
              st.y = curveSurfaceY(ledge, st.x);
              st.facing = st.hangSide === "left" ? 1 : -1;
              st.vx = st.facing * SPECIES_SPEED[pet.species];
              st.modeRemaining = 1.8;
              st.emotion = "♥";
              st.emotionRemaining = 0.9;
            } else {
              // Let go and drop!
              st.mode = "fall";
              st.pose = "falling";
              st.ledgeId = null;
              st.vy = 20;
              st.vx = st.hangSide === "left" ? -16 : 16;
            }
          }
          continue;
        }

        if (st.mode === "fall") {
          const gravity = pet.species === "bird" ? 380 : 920;
          st.vy = Math.min(540, st.vy + gravity * dt);
          const prevY = st.y;
          const nextY = st.y + st.vy * dt;
          st.x = clamp(st.x + st.vx * dt, PET_HALF + 6, vw - PET_HALF - 6);
          st.y = nextY;
          st.pose = "falling";
          st.swingDeg = clamp(st.vx * 0.08, -10, 10);

          // Check catching any ledge below
          let caught: Ledge | null = null;
          let minCatchY = Infinity;
          for (const l of ledges) {
            if (st.x >= l.left + 4 && st.x <= l.right - 4) {
              const surfY = curveSurfaceY(l, st.x);
              if (prevY <= surfY + 6 && nextY >= surfY && surfY < minCatchY) {
                caught = l;
                minCatchY = surfY;
              }
            }
          }

          if (caught) {
            st.y = minCatchY;
            st.vy = 0;
            st.vx = 0;
            st.swingDeg = 0;
            st.ledgeId = caught.id;
            st.mode = "idle";
            st.pose = "idle";
            st.modeRemaining = 0.55 + Math.random() * 0.8;
          } else if (st.y >= floorY) {
            st.y = floorY;
            st.vy = 0;
            st.vx = 0;
            st.swingDeg = 0;
            st.ledgeId = "floor";
            st.mode = "idle";
            st.pose = "idle";
            st.modeRemaining = 0.7 + Math.random() * 1.1;
          }
          continue;
        }

        // Grounded on a ledge or floor (walk / idle / sleep)
        const activeLedge =
          ledges.find((l) => l.id === st.ledgeId) ?? ledges[ledges.length - 1];
        if (!activeLedge) continue;

        // If the page scrolled and left the pet stranded above empty space, gently drop
        if (!activeLedge.isFloor && (st.x < activeLedge.left - 8 || st.x > activeLedge.right + 8)) {
          st.mode = "fall";
          st.pose = "falling";
          st.ledgeId = null;
          st.vy = 10;
          continue;
        }

        // Follow vertical position & curved surface contour of the active element
        st.y = curveSurfaceY(activeLedge, st.x);
        st.swingDeg = 0;

        if (st.mode === "walk") {
          st.pose = "walking";
          const nextX = st.x + st.vx * dt;

          // Subtle cursor curiosity if pointer is close & resting above
          if (pointerRef.current.active && Math.random() < 0.015) {
            const dxCursor = pointerRef.current.x - st.x;
            const dyCursor = pointerRef.current.y - st.y;
            if (Math.abs(dxCursor) < 120 && Math.abs(dyCursor) < 80) {
              st.facing = dxCursor >= 0 ? 1 : -1;
              st.vx = st.facing * SPECIES_SPEED[pet.species];
            }
          }

          // Edge reached on elevated ledge! Hang, hop down, or turn around
          if (nextX <= activeLedge.left + 5 || nextX >= activeLedge.right - 5) {
            const hitSide: "left" | "right" =
              nextX <= activeLedge.left + 5 ? "left" : "right";
            st.x =
              hitSide === "left" ? activeLedge.left + 5 : activeLedge.right - 5;

            if (!activeLedge.isFloor && activeLedge.y < floorY - 56 && Math.random() < 0.48) {
              st.mode = "hang";
              st.pose = "hanging";
              st.hangSide = hitSide;
              st.hangStartX =
                hitSide === "left" ? activeLedge.left + 2 : activeLedge.right - 2;
              st.hangStartY = activeLedge.y;
              st.x = st.hangStartX;
              st.y = st.hangStartY + PET_SIZE - 4;
              st.modeRemaining = 2.1 + Math.random() * 1.8;
              st.emotion = "?";
              st.emotionRemaining = 1.0;
              continue;
            }

            // Otherwise turn around smoothly
            st.facing = hitSide === "left" ? 1 : -1;
            st.vx = st.facing * SPECIES_SPEED[pet.species];
          } else {
            st.x = nextX;
          }
        }

        // Pet-to-pet conversations, gossip, pranks, fights, breakups & witness drama
        if (
          (st.mode === "walk" || st.mode === "idle") &&
          st.greetCooldown <= 0 &&
          activePets.length > 1
        ) {
          for (const otherPet of activePets) {
            if (otherPet.id === pet.id) continue;
            const other = statesRef.current.get(otherPet.id);
            if (!other) continue;
            if (
              (other.mode === "walk" || other.mode === "idle") &&
              other.greetCooldown <= 0 &&
              Math.abs(other.x - st.x) < 76 &&
              Math.abs(other.y - st.y) < 26
            ) {
              const pairKey = getPairKey(pet.id, otherPet.id);
              const prevBond = bondsRef.current.get(pairKey);
              const isForcedDrama = forceDramaRef.current;
              forceDramaRef.current = false;

              const turn = pickPetInteraction(
                pet,
                otherPet,
                prevBond,
                activePets,
                isForcedDrama
              );
              const updatedBond = applyBondInteraction(
                prevBond,
                pet,
                otherPet,
                turn
              );
              bondsRef.current.set(pairKey, updatedBond);
              recordBondUpdateRef.current(updatedBond);

              const becameCouple =
                prevBond?.stage !== "couple" && updatedBond.stage === "couple";
              const tone: PetSpeechTone =
                turn.kind === "fight" ||
                turn.kind === "breakup" ||
                turn.kind === "betrayal" ||
                turn.kind === "ex-drama"
                  ? "fight"
                  : turn.kind === "flirt" || turn.kind === "couple"
                  ? "love"
                  : turn.kind === "gossip" ||
                    turn.kind === "prank" ||
                    turn.kind === "alliance"
                  ? "drama"
                  : "neutral";

              // Log noteworthy drama or stage milestone transitions
              const stageChanged = prevBond?.stage !== updatedBond.stage;
              if (
                stageChanged ||
                turn.kind === "fight" ||
                turn.kind === "breakup" ||
                turn.kind === "betrayal" ||
                turn.kind === "gossip" ||
                turn.kind === "prank" ||
                turn.kind === "alliance" ||
                turn.kind === "ex-drama"
              ) {
                const dramaItem: Omit<PetDramaEvent, "id" | "createdAt"> = {
                  headline: stageChanged
                    ? `${pet.name} & ${otherPet.name} ${updatedBond.lastEvent}`
                    : updatedBond.lastEvent,
                  tone,
                };
                addDramaEventRef.current(dramaItem);
              }

              // Face each other and hold a cozy social spacing
              st.facing = other.x >= st.x ? 1 : -1;
              other.facing = st.facing === 1 ? -1 : 1;
              if (Math.abs(other.x - st.x) < 28) {
                const midX = (st.x + other.x) / 2;
                st.x = clamp(midX - st.facing * 15, PET_HALF + 6, vw - PET_HALF - 6);
                other.x = clamp(midX - other.facing * 15, PET_HALF + 6, vw - PET_HALF - 6);
              }

              st.vx = 0;
              other.vx = 0;
              st.greetCooldown = 8.5;
              other.greetCooldown = 8.5;
              st.emotion = becameCouple ? "♥" : null;
              other.emotion = becameCouple ? "♥" : null;
              st.emotionRemaining = becameCouple ? 1.8 : 0;
              other.emotionRemaining = becameCouple ? 1.8 : 0;

              const isScuffle =
                turn.kind === "fight" ||
                turn.kind === "breakup" ||
                turn.kind === "betrayal";
              const mode: BehaviorMode = isScuffle ? "fight" : "talk";

              st.mode = mode;
              st.pose = isScuffle ? "grumpy" : turn.poseA;
              st.speech = turn.lineA;
              st.speechTone = tone;
              st.socialPartnerId = otherPet.id;
              st.socialPhase = "lead";
              st.socialReplyLine = null;
              st.socialReplyPose = null;
              st.socialReactPose =
                turn.kind === "flirt" || turn.kind === "couple"
                  ? "blushing"
                  : isScuffle
                  ? "grumpy"
                  : "happy";
              st.socialKind = turn.kind;
              st.socialStageAfter = updatedBond.stage;
              st.socialWasNewCouple = becameCouple;
              st.socialTimer = 0;

              other.mode = mode;
              other.pose = isScuffle ? "grumpy" : "idle";
              other.speech = null;
              other.speechTone = tone;
              other.socialPartnerId = pet.id;
              other.socialPhase = "reply";
              other.socialReplyLine = turn.lineB;
              other.socialReplyPose = turn.poseB;
              other.socialReplyTone = tone;
              other.socialReactPose = turn.poseB;
              other.socialKind = turn.kind;
              other.socialStageAfter = updatedBond.stage;
              other.socialWasNewCouple = becameCouple;
              other.socialTimer = 0;

              // Check nearby 3rd-pet witness for jealousy, popcorn drama, bestie defense, or gossip catches!
              if (activePets.length >= 3) {
                for (const witnessPet of activePets) {
                  if (witnessPet.id === pet.id || witnessPet.id === otherPet.id) {
                    continue;
                  }
                  const witness = statesRef.current.get(witnessPet.id);
                  if (
                    !witness ||
                    (witness.mode !== "walk" && witness.mode !== "idle") ||
                    Math.hypot(witness.x - st.x, witness.y - st.y) > 260
                  ) {
                    continue;
                  }
                  const reaction = pickWitnessReaction(
                    witnessPet,
                    pet,
                    otherPet,
                    turn,
                    bondsRef.current
                  );
                  if (!reaction) continue;

                  witness.facing = (st.x + other.x) / 2 >= witness.x ? 1 : -1;
                  witness.vx = 0;
                  witness.mode = "talk";
                  witness.pose = reaction.pose;
                  witness.speech = reaction.line;
                  witness.speechTone = reaction.tone;
                  witness.socialPartnerId = null;
                  witness.socialPhase = null;
                  witness.socialReplyLine = null;
                  witness.socialTimer = 0.8;
                  witness.greetCooldown = 9;

                  const witnessUpdates: PetBond[] = [];

                  if (reaction.triggerBreakupWith) {
                    const cheaterPet =
                      reaction.triggerBreakupWith === pet.id ? pet : otherPet;
                    const rivalPet = cheaterPet.id === pet.id ? otherPet : pet;
                    const pairWCheater = getPairKey(witnessPet.id, cheaterPet.id);
                    const oldPartnerBond = bondsRef.current.get(pairWCheater);
                    const nextPartnerBond: PetBond = {
                      pairKey: pairWCheater,
                      petAId:
                        witnessPet.id < cheaterPet.id ? witnessPet.id : cheaterPet.id,
                      petBId:
                        witnessPet.id < cheaterPet.id ? cheaterPet.id : witnessPet.id,
                      affinity: Math.max(-100, (oldPartnerBond?.affinity ?? 30) - 42),
                      romance: -45,
                      wasCouple: true,
                      lastKind: "breakup",
                      interactions: (oldPartnerBond?.interactions ?? 1) + 1,
                      stage: "exes",
                      lastEvent: `broke up over ${rivalPet.name}!! ✕`,
                      updatedAt: new Date().toISOString(),
                    };
                    bondsRef.current.set(pairWCheater, nextPartnerBond);
                    witnessUpdates.push(nextPartnerBond);

                    const pairWRival = getPairKey(witnessPet.id, rivalPet.id);
                    const oldRivalBond = bondsRef.current.get(pairWRival);
                    const nextAff = Math.max(-100, (oldRivalBond?.affinity ?? 0) - 28);
                    const nextInter = (oldRivalBond?.interactions ?? 0) + 1;
                    const nextRivalBond: PetBond = {
                      pairKey: pairWRival,
                      petAId:
                        witnessPet.id < rivalPet.id ? witnessPet.id : rivalPet.id,
                      petBId:
                        witnessPet.id < rivalPet.id ? rivalPet.id : witnessPet.id,
                      affinity: nextAff,
                      romance: (oldRivalBond?.romance ?? 0) - 20,
                      wasCouple: oldRivalBond?.wasCouple,
                      lastKind: "fight",
                      interactions: nextInter,
                      stage: deriveRelationshipStage(nextAff, nextInter, -20),
                      lastEvent: `started feuding over ${cheaterPet.name} ⚡`,
                      updatedAt: new Date().toISOString(),
                    };
                    bondsRef.current.set(pairWRival, nextRivalBond);
                    witnessUpdates.push(nextRivalBond);
                  } else if (reaction.rivalWith) {
                    const targetPet =
                      reaction.rivalWith === pet.id ? pet : otherPet;
                    const pairWTarget = getPairKey(witnessPet.id, targetPet.id);
                    const oldTargetBond = bondsRef.current.get(pairWTarget);
                    const nextAff = Math.max(-100, (oldTargetBond?.affinity ?? 0) - 20);
                    const nextInter = (oldTargetBond?.interactions ?? 0) + 1;
                    const nextTargetBond: PetBond = {
                      pairKey: pairWTarget,
                      petAId:
                        witnessPet.id < targetPet.id ? witnessPet.id : targetPet.id,
                      petBId:
                        witnessPet.id < targetPet.id ? targetPet.id : witnessPet.id,
                      affinity: nextAff,
                      romance: (oldTargetBond?.romance ?? 0) - 10,
                      wasCouple: oldTargetBond?.wasCouple,
                      lastKind: "fight",
                      interactions: nextInter,
                      stage: deriveRelationshipStage(
                        nextAff,
                        nextInter,
                        (oldTargetBond?.romance ?? 0) - 10,
                        oldTargetBond?.wasCouple
                      ),
                      lastEvent: `${witnessPet.name} beefed with ${targetPet.name} ⚡`,
                      updatedAt: new Date().toISOString(),
                    };
                    bondsRef.current.set(pairWTarget, nextTargetBond);
                    witnessUpdates.push(nextTargetBond);
                  }

                  if (witnessUpdates.length > 0) {
                    applyExternalBondUpdatesRef.current(witnessUpdates);
                  }
                  if (reaction.dramaHeadline) {
                    addDramaEventRef.current({
                      headline: reaction.dramaHeadline,
                      tone: reaction.tone,
                    });
                  }
                  break;
                }
              }

              break;
            }
          }
        }

        st.modeRemaining -= dt;
        if (st.modeRemaining <= 0) {
          chooseNextBehavior(st, pet, ledges);
        }
      }

      // Throttle React state flush to ~32fps for effortless smoothness with minimal re-renders
      renderAccum += dt;
      if (renderAccum >= 0.03) {
        renderAccum = 0;
        const nextSnapshots: PetRenderSnapshot[] = [];
        for (const pet of activePets) {
          const st = statesRef.current.get(pet.id);
          if (!st) continue;
          nextSnapshots.push({
            id: pet.id,
            pet,
            x: st.x,
            y: st.y,
            facing: st.facing,
            pose: st.pose,
            walkFrame: st.walkFrame,
            swingDeg: st.swingDeg,
            emotion: st.emotion,
            speech: st.speech,
            speechTone: st.speechTone,
          });
        }
        setSnapshots(nextSnapshots);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [mounted, reducedMotion, activePets, tourActive]);

  if (!mounted || tourActive || !petsEnabled || snapshots.length === 0) return null;

  return (
    <div
      data-pet-stage="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
      aria-live="off"
    >
      {snapshots.map((snap) => {
        const left = snap.x - PET_HALF;
        const top = snap.y - PET_SIZE;
        return (
          <button
            key={snap.id}
            type="button"
            aria-label={`${snap.pet.name} the ${snap.pet.species} — click to pet or drag`}
            title={`${snap.pet.name} (${snap.pet.species}) — click to pet, drag to carry & drop`}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              const st = statesRef.current.get(snap.id);
              if (!st) return;
              dragRef.current = {
                petId: snap.id,
                startX: e.clientX,
                startY: e.clientY,
                offsetX: e.clientX - st.x,
                offsetY: e.clientY - st.y,
                lastX: st.x,
                moved: false,
              };
            }}
            className="pointer-events-auto absolute touch-none cursor-grab active:cursor-grabbing focus:outline-none"
            style={{
              left: 0,
              top: 0,
              width: PET_SIZE,
              height: PET_SIZE,
              transform: `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`,
              willChange: "transform",
            }}
          >
            <PetSprite
              species={snap.pet.species}
              pose={snap.pose}
              facing={snap.facing}
              color={snap.pet.color}
              walkFrame={snap.walkFrame}
              swingDeg={snap.swingDeg}
              emotion={snap.emotion}
              speech={snap.speech}
              speechTone={snap.speechTone}
              size={PET_SIZE}
            />
          </button>
        );
      })}
    </div>
  );
}
