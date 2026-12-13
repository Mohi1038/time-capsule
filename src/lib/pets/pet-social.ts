import type { PetPose, PetSpeechTone } from "@/components/pets/pet-sprite";

export type PetRelationshipStage =
  | "strangers"
  | "acquaintances"
  | "friends"
  | "besties"
  | "crushing"
  | "couple"
  | "exes"
  | "bickering"
  | "rivals"
  | "nemeses"
  | "allies";

export type PetInteractionKind =
  | "chat"
  | "bestie"
  | "gossip"
  | "prank"
  | "alliance"
  | "betrayal"
  | "flirt"
  | "couple"
  | "breakup"
  | "ex-drama"
  | "fight"
  | "makeup";

export interface PetBond {
  pairKey: string;
  petAId: string;
  petBId: string;
  affinity: number;
  romance?: number;
  wasCouple?: boolean;
  lastKind?: PetInteractionKind;
  interactions: number;
  stage: PetRelationshipStage;
  lastEvent: string;
  updatedAt: string;
}

export interface PetDramaEvent {
  id: string;
  headline: string;
  tone: PetSpeechTone;
  createdAt: string;
}

export interface ConversationTurn {
  kind: PetInteractionKind;
  lineA: string;
  lineB: string;
  poseA: PetPose;
  poseB: PetPose;
  delta: number;
  romanceDelta: number;
  targetName?: string;
  eventSummary: (nameA: string, nameB: string) => string;
}

export interface WitnessReaction {
  line: string;
  pose: PetPose;
  tone: PetSpeechTone;
  dramaHeadline?: string;
  triggerBreakupWith?: string;
  rivalWith?: string;
}

interface TurnTemplate {
  kind: PetInteractionKind;
  lineA: string;
  lineB: string;
  poseA: PetPose;
  poseB: PetPose;
  delta: number;
  romanceDelta: number;
  summary: string;
  needsThirdPet?: boolean;
}

const CHAT_TEMPLATES: TurnTemplate[] = [
  {
    kind: "chat",
    lineA: "hey {b}!",
    lineB: "hii {a}!",
    poseA: "happy",
    poseB: "happy",
    delta: 8,
    romanceDelta: 2,
    summary: "chatted on a headline",
  },
  {
    kind: "chat",
    lineA: "comfy spot!",
    lineB: "stay awhile",
    poseA: "sitting",
    poseB: "idle",
    delta: 7,
    romanceDelta: 1,
    summary: "hung out together",
  },
  {
    kind: "chat",
    lineA: "nice words here",
    lineB: "i like this line",
    poseA: "idle",
    poseB: "happy",
    delta: 7,
    romanceDelta: 1,
    summary: "read the page together",
  },
];

const BESTIE_TEMPLATES: TurnTemplate[] = [
  {
    kind: "bestie",
    lineA: "bestie!! ★",
    lineB: "always got u!",
    poseA: "happy",
    poseB: "happy",
    delta: 13,
    romanceDelta: 0,
    summary: "had a besties hype moment",
  },
  {
    kind: "bestie",
    lineA: "nobody cooler than u",
    lineB: "stop we're iconic",
    poseA: "happy",
    poseB: "blushing",
    delta: 12,
    romanceDelta: 0,
    summary: "hyped each other up ★",
  },
  {
    kind: "bestie",
    lineA: "ride or die!",
    lineB: "forever!!",
    poseA: "jumping",
    poseB: "happy",
    delta: 14,
    romanceDelta: 0,
    summary: "swore bestie loyalty",
  },
];

const GOSSIP_TEMPLATES: TurnTemplate[] = [
  {
    kind: "gossip",
    lineA: "did u see {c}?!",
    lineB: "shhh dont laugh",
    poseA: "plotting",
    poseB: "plotting",
    delta: 10,
    romanceDelta: 0,
    summary: "whispered tea about {c}",
    needsThirdPet: true,
  },
  {
    kind: "gossip",
    lineA: "so... {c} told me",
    lineB: "no way!! tell me",
    poseA: "plotting",
    poseB: "shocked",
    delta: 11,
    romanceDelta: 0,
    summary: "spilled gossip about {c}",
    needsThirdPet: true,
  },
  {
    kind: "gossip",
    lineA: "dont look at {c}...",
    lineB: "oop i looked",
    poseA: "plotting",
    poseB: "happy",
    delta: 9,
    romanceDelta: 0,
    summary: "side-eyed {c} together",
    needsThirdPet: true,
  },
];

const ALLIANCE_TEMPLATES: TurnTemplate[] = [
  {
    kind: "alliance",
    lineA: "team up on {c}?",
    lineB: "deal. hehehe",
    poseA: "plotting",
    poseB: "plotting",
    delta: 12,
    romanceDelta: 0,
    summary: "formed a secret alliance vs {c}",
    needsThirdPet: true,
  },
  {
    kind: "alliance",
    lineA: "we run this page",
    lineB: "u & me ✦",
    poseA: "plotting",
    poseB: "happy",
    delta: 11,
    romanceDelta: 0,
    summary: "plotted a takeover ✦",
  },
];

const PRANK_TEMPLATES: TurnTemplate[] = [
  {
    kind: "prank",
    lineA: "boo!!",
    lineB: "not funny!!",
    poseA: "plotting",
    poseB: "shocked",
    delta: -9,
    romanceDelta: -4,
    summary: "pulled a jump prank",
  },
  {
    kind: "prank",
    lineA: "made u look haha",
    lineB: "u little menace!",
    poseA: "happy",
    poseB: "grumpy",
    delta: -8,
    romanceDelta: -3,
    summary: "tricked each other",
  },
];

const BETRAYAL_TEMPLATES: TurnTemplate[] = [
  {
    kind: "betrayal",
    lineA: "u sided with {c}?!",
    lineB: "traitor!!",
    poseA: "shocked",
    poseB: "grumpy",
    delta: -26,
    romanceDelta: -18,
    summary: "feuded over {c}'s betrayal",
    needsThirdPet: true,
  },
  {
    kind: "betrayal",
    lineA: "u spilled my secret!",
    lineB: "it slipped!!",
    poseA: "grumpy",
    poseB: "shocked",
    delta: -24,
    romanceDelta: -14,
    summary: "clashed over leaked secrets",
  },
];

const FLIRT_TEMPLATES: TurnTemplate[] = [
  {
    kind: "flirt",
    lineA: "u look cute today",
    lineB: "stoppp ♥",
    poseA: "blushing",
    poseB: "blushing",
    delta: 12,
    romanceDelta: 16,
    summary: "shared a shy compliment",
  },
  {
    kind: "flirt",
    lineA: "stay close to me",
    lineB: "okay ♡",
    poseA: "blushing",
    poseB: "happy",
    delta: 11,
    romanceDelta: 15,
    summary: "walked side by side",
  },
  {
    kind: "flirt",
    lineA: "hey {b}...",
    lineB: "blushes ♥",
    poseA: "idle",
    poseB: "blushing",
    delta: 12,
    romanceDelta: 16,
    summary: "had a sweet moment",
  },
];

const COUPLE_TEMPLATES: TurnTemplate[] = [
  {
    kind: "couple",
    lineA: "love u ♥",
    lineB: "love u more ♥",
    poseA: "blushing",
    poseB: "blushing",
    delta: 9,
    romanceDelta: 10,
    summary: "shared a couple moment",
  },
  {
    kind: "couple",
    lineA: "nap together?",
    lineB: "right next to u",
    poseA: "happy",
    poseB: "blushing",
    delta: 8,
    romanceDelta: 8,
    summary: "cozied up side by side",
  },
  {
    kind: "couple",
    lineA: "my little world",
    lineB: "our little world ♡",
    poseA: "happy",
    poseB: "blushing",
    delta: 10,
    romanceDelta: 10,
    summary: "shared quiet words ♥",
  },
];

const BREAKUP_TEMPLATES: TurnTemplate[] = [
  {
    kind: "breakup",
    lineA: "were done!!",
    lineB: "fine!! go!",
    poseA: "grumpy",
    poseB: "shocked",
    delta: -34,
    romanceDelta: -48,
    summary: "broke up dramatically ✕",
  },
  {
    kind: "breakup",
    lineA: "i cant do this anymore",
    lineB: "dont walk away!",
    poseA: "grumpy",
    poseB: "shocked",
    delta: -32,
    romanceDelta: -45,
    summary: "split up on the page ✕",
  },
];

const EX_DRAMA_TEMPLATES: TurnTemplate[] = [
  {
    kind: "ex-drama",
    lineA: "oh. its u.",
    lineB: "still annoying i see",
    poseA: "grumpy",
    poseB: "grumpy",
    delta: -12,
    romanceDelta: -8,
    summary: "had awkward ex tension",
  },
  {
    kind: "ex-drama",
    lineA: "dont talk to me",
    lineB: "u walked near me!",
    poseA: "grumpy",
    poseB: "shocked",
    delta: -14,
    romanceDelta: -6,
    summary: "snapped as exes",
  },
];

const FIGHT_TEMPLATES: TurnTemplate[] = [
  {
    kind: "fight",
    lineA: "my ledge!",
    lineB: "i was here first!",
    poseA: "grumpy",
    poseB: "grumpy",
    delta: -16,
    romanceDelta: -10,
    summary: "argued over a spot",
  },
  {
    kind: "fight",
    lineA: "grr!",
    lineB: "hiss!!",
    poseA: "grumpy",
    poseB: "grumpy",
    delta: -18,
    romanceDelta: -12,
    summary: "had a tiny scuffle",
  },
  {
    kind: "fight",
    lineA: "u bumped me!",
    lineB: "watch your paws!",
    poseA: "grumpy",
    poseB: "grumpy",
    delta: -15,
    romanceDelta: -9,
    summary: "bonked into each other",
  },
  {
    kind: "fight",
    lineA: "back off!!",
    lineB: "make me!!",
    poseA: "grumpy",
    poseB: "grumpy",
    delta: -19,
    romanceDelta: -11,
    summary: "got into a noisy standoff",
  },
];

const MAKEUP_TEMPLATES: TurnTemplate[] = [
  {
    kind: "makeup",
    lineA: "sorry bout earlier",
    lineB: "we're okay ♥",
    poseA: "idle",
    poseB: "happy",
    delta: 20,
    romanceDelta: 10,
    summary: "made up after drama",
  },
  {
    kind: "makeup",
    lineA: "truce?",
    lineB: "truce!",
    poseA: "sitting",
    poseB: "happy",
    delta: 18,
    romanceDelta: 6,
    summary: "called a truce",
  },
  {
    kind: "makeup",
    lineA: "missed u honestly",
    lineB: "missed u too...",
    poseA: "blushing",
    poseB: "blushing",
    delta: 22,
    romanceDelta: 18,
    summary: "reconnected warmly",
  },
];

export function getPairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

export function deriveRelationshipStage(
  affinity: number,
  interactions: number,
  romance = 0,
  wasCouple = false,
  lastKind?: PetInteractionKind
): PetRelationshipStage {
  if (wasCouple && romance < 22 && affinity < 35) return "exes";
  if (romance >= 50 && interactions >= 3 && affinity >= 25) return "couple";
  if (romance >= 24 && interactions >= 2 && affinity >= 10) return "crushing";
  if (affinity >= 45 && interactions >= 3) return "besties";
  if (
    affinity >= 14 &&
    (lastKind === "gossip" || lastKind === "alliance")
  ) {
    return "allies";
  }
  if (affinity >= 12) return "friends";
  if (affinity <= -48) return "nemeses";
  if (affinity <= -26) return "rivals";
  if (affinity <= -10) return "bickering";
  if (interactions >= 1) return "acquaintances";
  return "strangers";
}

function interpolateLine(
  line: string,
  nameA: string,
  nameB: string,
  nameC?: string
): string {
  return line
    .replace(/\{a\}/g, nameA)
    .replace(/\{b\}/g, nameB)
    .replace(/\{c\}/g, nameC ?? "someone");
}

function pickRandom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function pickPetInteraction(
  petA: { id: string; name: string },
  petB: { id: string; name: string },
  bond?: PetBond,
  allPets: { id: string; name: string }[] = [],
  forceDrama = false
): ConversationTurn {
  const stage: PetRelationshipStage = bond?.stage ?? "strangers";
  const thirdPets = allPets.filter(
    (p) => p.id !== petA.id && p.id !== petB.id
  );
  const thirdPet = thirdPets.length > 0 ? pickRandom(thirdPets) : undefined;
  const hasThird = Boolean(thirdPet);

  const r = Math.random();
  let pool: TurnTemplate[];

  if (forceDrama) {
    if (stage === "couple") {
      pool = r < 0.45 ? BREAKUP_TEMPLATES : r < 0.72 ? FIGHT_TEMPLATES : PRANK_TEMPLATES;
    } else if (stage === "exes") {
      pool = r < 0.6 ? EX_DRAMA_TEMPLATES : MAKEUP_TEMPLATES;
    } else {
      const dramaPools: TurnTemplate[][] = [
        FIGHT_TEMPLATES,
        PRANK_TEMPLATES,
        FLIRT_TEMPLATES,
      ];
      if (hasThird) {
        dramaPools.push(GOSSIP_TEMPLATES, ALLIANCE_TEMPLATES, BETRAYAL_TEMPLATES);
      }
      pool = pickRandom(dramaPools);
    }
  } else if (stage === "couple") {
    if (r < 0.52) pool = COUPLE_TEMPLATES;
    else if (r < 0.72) pool = FLIRT_TEMPLATES;
    else if (r < 0.88) pool = hasThird ? GOSSIP_TEMPLATES : PRANK_TEMPLATES;
    else if (r < 0.95) pool = FIGHT_TEMPLATES;
    else pool = BREAKUP_TEMPLATES;
  } else if (stage === "exes") {
    if (r < 0.58) pool = EX_DRAMA_TEMPLATES;
    else if (r < 0.82) pool = FIGHT_TEMPLATES;
    else pool = MAKEUP_TEMPLATES;
  } else if (stage === "besties" || stage === "allies") {
    if (r < 0.34) pool = BESTIE_TEMPLATES;
    else if (r < 0.62) pool = hasThird ? GOSSIP_TEMPLATES : PRANK_TEMPLATES;
    else if (r < 0.80) pool = hasThird ? ALLIANCE_TEMPLATES : BESTIE_TEMPLATES;
    else if (r < 0.92) pool = PRANK_TEMPLATES;
    else pool = BETRAYAL_TEMPLATES.filter((t) => hasThird || !t.needsThirdPet);
  } else if (stage === "crushing") {
    if (r < 0.56) pool = FLIRT_TEMPLATES;
    else if (r < 0.76) pool = CHAT_TEMPLATES;
    else if (r < 0.90) pool = hasThird ? GOSSIP_TEMPLATES : PRANK_TEMPLATES;
    else pool = FIGHT_TEMPLATES;
  } else if (stage === "bickering" || stage === "rivals" || stage === "nemeses") {
    if (r < 0.50) pool = FIGHT_TEMPLATES;
    else if (r < 0.70) pool = PRANK_TEMPLATES;
    else if (r < 0.84 && hasThird) pool = BETRAYAL_TEMPLATES;
    else pool = MAKEUP_TEMPLATES;
  } else if (stage === "friends") {
    if (r < 0.25) pool = BESTIE_TEMPLATES;
    else if (r < 0.48 && hasThird) pool = GOSSIP_TEMPLATES;
    else if (r < 0.68) pool = FLIRT_TEMPLATES;
    else if (r < 0.84) pool = PRANK_TEMPLATES;
    else pool = FIGHT_TEMPLATES;
  } else {
    // strangers / acquaintances
    if (r < 0.28) pool = CHAT_TEMPLATES;
    else if (r < 0.50 && hasThird) pool = GOSSIP_TEMPLATES;
    else if (r < 0.70) pool = FLIRT_TEMPLATES;
    else if (r < 0.86) pool = PRANK_TEMPLATES;
    else pool = FIGHT_TEMPLATES;
  }

  const eligible = pool.filter((t) => hasThird || !t.needsThirdPet);
  const chosen = pickRandom(eligible.length > 0 ? eligible : CHAT_TEMPLATES);

  return {
    kind: chosen.kind,
    lineA: interpolateLine(chosen.lineA, petA.name, petB.name, thirdPet?.name),
    lineB: interpolateLine(chosen.lineB, petA.name, petB.name, thirdPet?.name),
    poseA: chosen.poseA,
    poseB: chosen.poseB,
    delta: chosen.delta,
    romanceDelta: chosen.romanceDelta,
    targetName: thirdPet?.name,
    eventSummary: (a, b) =>
      `${a} & ${b} ${interpolateLine(chosen.summary, a, b, thirdPet?.name)}`,
  };
}

export function applyBondInteraction(
  existing: PetBond | undefined,
  petA: { id: string; name: string },
  petB: { id: string; name: string },
  turn: ConversationTurn
): PetBond {
  const [sortedA, sortedB] =
    petA.id < petB.id ? [petA, petB] : [petB, petA];
  const pairKey = getPairKey(petA.id, petB.id);
  const prevStage = existing?.stage ?? "strangers";
  const nextAffinity = Math.max(
    -100,
    Math.min(100, (existing?.affinity ?? 0) + turn.delta)
  );
  const nextRomance = Math.max(
    -100,
    Math.min(100, (existing?.romance ?? 0) + turn.romanceDelta)
  );
  const nextInteractions = (existing?.interactions ?? 0) + 1;
  const wasCouple =
    Boolean(existing?.wasCouple) ||
    prevStage === "couple" ||
    turn.kind === "breakup";

  let nextStage = deriveRelationshipStage(
    nextAffinity,
    nextInteractions,
    nextRomance,
    wasCouple && turn.kind !== "makeup",
    turn.kind
  );

  // Makeup from exes turns back into friends/acquaintances so they can move on or re-crush
  if (prevStage === "exes" && turn.kind === "makeup") {
    nextStage = nextAffinity >= 12 ? "friends" : "acquaintances";
  }
  if (turn.kind === "breakup") {
    nextStage = "exes";
  }

  let lastEvent = turn.eventSummary(petA.name, petB.name);
  if (nextStage !== prevStage) {
    if (nextStage === "couple") {
      lastEvent = "became a couple ♥";
    } else if (nextStage === "exes") {
      lastEvent = "broke up!! ✕";
    } else if (nextStage === "besties") {
      lastEvent = "became besties ★";
    } else if (nextStage === "allies") {
      lastEvent = "started plotting together ✦";
    } else if (nextStage === "crushing") {
      lastEvent = "started crushing ♡";
    } else if (nextStage === "nemeses") {
      lastEvent = "became sworn nemeses 💢";
    } else if (nextStage === "rivals") {
      lastEvent = "became rivals ⚡";
    } else if (
      (prevStage === "bickering" ||
        prevStage === "rivals" ||
        prevStage === "nemeses" ||
        prevStage === "exes") &&
      (nextStage === "acquaintances" || nextStage === "friends")
    ) {
      lastEvent = "made up & smoothed things over";
    }
  }

  return {
    pairKey,
    petAId: sortedA.id,
    petBId: sortedB.id,
    affinity: nextAffinity,
    romance: nextRomance,
    wasCouple: wasCouple && nextStage === "exes" ? true : prevStage === "couple" && turn.kind !== "breakup",
    lastKind: turn.kind,
    interactions: nextInteractions,
    stage: nextStage,
    lastEvent,
    updatedAt: new Date().toISOString(),
  };
}

export function pickWitnessReaction(
  witness: { id: string; name: string },
  petA: { id: string; name: string },
  petB: { id: string; name: string },
  turn: ConversationTurn,
  bonds: Map<string, PetBond>
): WitnessReaction | null {
  const bondWithA = bonds.get(getPairKey(witness.id, petA.id));
  const bondWithB = bonds.get(getPairKey(witness.id, petB.id));

  // 1. Caught partner flirting / couple moment! (Jealousy & instant breakup!)
  if (turn.kind === "flirt" || turn.kind === "couple") {
    const aIsPartner =
      bondWithA?.stage === "couple" || bondWithA?.stage === "crushing";
    const bIsPartner =
      bondWithB?.stage === "couple" || bondWithB?.stage === "crushing";

    if (aIsPartner || bIsPartner) {
      const cheater = aIsPartner ? petA : petB;
      const other = aIsPartner ? petB : petA;
      return {
        line: "excuse me?!",
        pose: "shocked",
        tone: "fight",
        dramaHeadline: `${witness.name} caught ${cheater.name} flirting with ${other.name}!!`,
        triggerBreakupWith: cheater.id,
        rivalWith: other.id,
      };
    }
  }

  // 2. Caught gossiping right in front of the target!
  if (turn.kind === "gossip" && turn.targetName === witness.name) {
    return {
      line: "i heard that!!",
      pose: "grumpy",
      tone: "fight",
      dramaHeadline: `${witness.name} caught ${petA.name} & ${petB.name} gossiping!!`,
      rivalWith: petA.id,
    };
  }

  // 3. Bestie jumps in to defend friend
  if (turn.kind === "fight" || turn.kind === "prank" || turn.kind === "betrayal") {
    if (bondWithA?.stage === "besties" || bondWithB?.stage === "besties") {
      const friend = bondWithA?.stage === "besties" ? petA : petB;
      const aggressor = friend.id === petA.id ? petB : petA;
      return {
        line: `leave ${friend.name} alone!`,
        pose: "grumpy",
        tone: "fight",
        dramaHeadline: `${witness.name} backed up bestie ${friend.name} vs ${aggressor.name}`,
        rivalWith: aggressor.id,
      };
    }
  }

  // 4. Popcorn / bystander watching fights, breakups, betrayals, or ex-drama
  if (
    turn.kind === "fight" ||
    turn.kind === "breakup" ||
    turn.kind === "betrayal" ||
    turn.kind === "ex-drama"
  ) {
    return {
      line: pickRandom([
        "oooh drama!!",
        "grabbing popcorn",
        "tea is hot rn",
        "fight! fight!",
        "not again...",
      ]),
      pose: "shocked",
      tone: "drama",
      dramaHeadline: `${witness.name} watched ${petA.name} & ${petB.name}'s drama`,
    };
  }

  // 5. Third-wheeling couples/flirting
  if (turn.kind === "couple" || turn.kind === "flirt") {
    return {
      line: pickRandom([
        "get a room...",
        "im right here...",
        "third wheeling...",
        "awkward lol",
      ]),
      pose: "idle",
      tone: "drama",
    };
  }

  return null;
}

export function formatBondBadge(stage: PetRelationshipStage): {
  label: string;
  symbol: string;
} {
  switch (stage) {
    case "couple":
      return { label: "couple", symbol: "♥" };
    case "crushing":
      return { label: "crushing", symbol: "♡" };
    case "besties":
      return { label: "besties", symbol: "★" };
    case "allies":
      return { label: "plotting", symbol: "✦" };
    case "friends":
      return { label: "friends", symbol: "·" };
    case "exes":
      return { label: "exes", symbol: "✕" };
    case "bickering":
      return { label: "bickering", symbol: "⚡" };
    case "rivals":
      return { label: "rivals", symbol: "⚡" };
    case "nemeses":
      return { label: "nemeses", symbol: "💢" };
    case "acquaintances":
      return { label: "chatting", symbol: "…" };
    case "strangers":
      return { label: "new", symbol: "·" };
  }
}
