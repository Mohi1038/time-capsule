import crypto from "node:crypto";
import { hashPassword } from "@/lib/auth/session";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_THEME_CONFIG,
} from "@/lib/types";
import { toLocalDateKey } from "@/lib/utils";
import { DEMO_EMAIL, DEMO_USER_ID } from "@/lib/demo";
import { deleteCapsuleData, type LocalDatabase } from "./local-store";

export { DEMO_EMAIL, DEMO_USER_ID };
export const COLLABORATOR_EMAIL = "maya@timecapsule.local";

function offsetDate(daysFromNow: number, hour = 18): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function offsetDateKey(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return toLocalDateKey(d);
}

export function clearDemoWorldForUser(db: LocalDatabase, userId: string) {
  const demoCapsules = db.capsules.filter(
    (c) => c.ownerId === userId && c.isDemo
  );
  for (const c of demoCapsules) {
    deleteCapsuleData(db, c.id);
  }
  db.milestones = db.milestones.filter(
    (m) => !(m.ownerId === userId && m.isDemo)
  );
  db.calendarNotes = db.calendarNotes.filter(
    (n) => !(n.ownerId === userId && n.isDemo)
  );
}

export function seedDemoWorldForUser(
  db: LocalDatabase,
  userId: string,
  displayName: string
) {
  clearDemoWorldForUser(db, userId);

  let maya = db.users.find((u) => u.email === COLLABORATOR_EMAIL);
  if (!maya) {
    maya = {
      id: "demo-user-maya",
      email: COLLABORATOR_EMAIL,
      displayName: "maya lin",
      intro: "saving ticket stubs, rainy mornings, and voice memos.",
      avatarMediaId: null,
      passwordHash: hashPassword(crypto.randomBytes(16).toString("hex")),
      theme: DEFAULT_THEME_CONFIG,
      customCategories: [...DEFAULT_CATEGORIES],
      notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
      createdAt: offsetDate(-200),
    };
    db.users.push(maya);
  }

  const nowIso = new Date().toISOString();
  const lowerName = displayName.toLowerCase();

  // 1. ready to open now — Medium-style story with inline photo, voicemail, and song blocks
  const c1Id = crypto.randomUUID();
  const c1ContribId = crypto.randomUUID();
  const c1Photo1Id = crypto.randomUUID();
  const c1Photo2Id = crypto.randomUUID();
  const c1AudioId = crypto.randomUUID();

  db.capsules.push({
    id: c1Id,
    ownerId: userId,
    title: "before the year turns",
    openingMessage: "open this when the winter light comes back and the house is quiet.",
    category: "letters to myself",
    milestoneType: "new_year",
    milestoneLabel: "winter letter",
    status: "sealed",
    unlockAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    sealedAt: offsetDate(-92),
    openedAt: null,
    coverMediaId: null,
    coverDemoPath: "/demo/coastal-dusk.jpg",
    isCollaborative: false,
    visibilityMode: "private_envelopes",
    letterFont: "serif",
    isDemo: true,
    createdAt: offsetDate(-92),
    updatedAt: offsetDate(-92),
  });
  db.contributions.push({
    id: c1ContribId,
    capsuleId: c1Id,
    authorId: userId,
    authorName: lowerName,
    letterBody:
      "i wrote this at the end of a long autumn evening with the window cracked just enough to hear the tide. for months i kept waiting for things to feel finished before writing anything down. tonight i realised the unfinished days are the ones worth keeping.\n\nremember how quiet the room was when you closed this. coffee cooling by your elbow, a slow walk down to the water, and the relief of letting a year go without forcing a neat ending onto it.",
    blocks: [
      {
        id: crypto.randomUUID(),
        type: "paragraph",
        text: `dear future ${lowerName},\n\ni wrote this at the end of a long autumn evening with the window cracked just enough to hear the tide. for months i kept waiting for things to feel finished before writing anything down. tonight i realised the unfinished days are the ones worth keeping.`,
      },
      {
        id: crypto.randomUUID(),
        type: "photo",
        mediaId: c1Photo1Id,
        url: "/demo/coastal-dusk.jpg",
        caption: "last light from the upstairs window.",
      },
      {
        id: crypto.randomUUID(),
        type: "paragraph",
        text: "remember how quiet the room was when you closed this. coffee cooling by your elbow, a slow walk down to the water, and the relief of letting a year go without forcing a neat ending onto it.",
      },
      {
        id: crypto.randomUUID(),
        type: "audio",
        mediaId: c1AudioId,
        url: "/demo/ambient-note.wav",
        caption: "late-night chord sketch by the window",
      },
      {
        id: crypto.randomUUID(),
        type: "song",
        title: "holocene",
        artist: "bon iver",
        url: "https://open.spotify.com/search/Holocene%20Bon%20Iver",
        note: "played twice while the sky went slate-blue outside.",
        provider: "spotify",
      },
    ],
    letterFont: "serif",
    music: {
      title: "holocene",
      artist: "bon iver",
      url: "https://open.spotify.com/search/Holocene%20Bon%20Iver",
      note: "played twice while the sky went slate-blue outside.",
      provider: "spotify",
    },
    notes: [],
    isPrivateUntilUnlock: true,
    sealedAt: offsetDate(-92),
    updatedAt: offsetDate(-92),
  });
  db.media.push(
    {
      id: c1Photo1Id,
      capsuleId: c1Id,
      contributionId: c1ContribId,
      ownerId: userId,
      kind: "photo",
      filename: "coastal-dusk.jpg",
      mimeType: "image/jpeg",
      size: 584000,
      caption: "last light from the upstairs window.",
      storagePath: null,
      demoPath: "/demo/coastal-dusk.jpg",
      isCover: true,
      createdAt: offsetDate(-92),
    },
    {
      id: c1Photo2Id,
      capsuleId: c1Id,
      contributionId: c1ContribId,
      ownerId: userId,
      kind: "photo",
      filename: "letters-table.jpg",
      mimeType: "image/jpeg",
      size: 729000,
      caption: "the desk before sealing.",
      storagePath: null,
      demoPath: "/demo/letters-table.jpg",
      isCover: false,
      createdAt: offsetDate(-92),
    },
    {
      id: c1AudioId,
      capsuleId: c1Id,
      contributionId: c1ContribId,
      ownerId: userId,
      kind: "audio",
      filename: "evening-room-chord.wav",
      mimeType: "audio/wav",
      size: 185000,
      caption: "late-night chord sketch by the window",
      storagePath: null,
      demoPath: "/demo/ambient-note.wav",
      isCover: false,
      createdAt: offsetDate(-92),
    }
  );
  db.contributors.push({
    id: crypto.randomUUID(),
    capsuleId: c1Id,
    userId,
    email: "",
    displayName: lowerName,
    role: "owner",
    status: "contributed",
    joinedAt: offsetDate(-92),
  });

  // 2. sealed collaborative capsule — unlocks in 21 days
  const c2Id = crypto.randomUUID();
  const c2UserContribId = crypto.randomUUID();
  const c2MayaContribId = crypto.randomUUID();
  db.capsules.push({
    id: c2Id,
    ownerId: userId,
    title: "our third autumn together",
    openingMessage:
      "two separate envelopes from the weekend in the pines — neither of us reads the other's until it opens.",
    category: "between us",
    milestoneType: "anniversary",
    milestoneLabel: "third anniversary",
    status: "sealed",
    unlockAt: offsetDate(21, 19),
    sealedAt: offsetDate(-14),
    openedAt: null,
    coverMediaId: null,
    coverDemoPath: "/demo/autumn-walk.jpg",
    isCollaborative: true,
    visibilityMode: "private_envelopes",
    letterFont: "handwriting",
    isDemo: true,
    createdAt: offsetDate(-15),
    updatedAt: offsetDate(-14),
  });
  db.contributions.push(
    {
      id: c2UserContribId,
      capsuleId: c2Id,
      authorId: userId,
      authorName: lowerName,
      letterBody:
        "you walked ten paces ahead of me along the ridge path trying to name every bird call and getting half of them wrong. that is still my favourite afternoon of the whole year.",
      letterFont: "handwriting",
      music: {
        title: "sea of love",
        artist: "cat power",
        url: "https://open.spotify.com/search/Sea%20of%20Love%20Cat%20Power",
        note: "playing softly from the car stereo after the rain.",
        provider: "spotify",
      },
      notes: [],
      isPrivateUntilUnlock: true,
      sealedAt: offsetDate(-14),
      updatedAt: offsetDate(-14),
    },
    {
      id: c2MayaContribId,
      capsuleId: c2Id,
      authorId: maya.id,
      authorName: maya.displayName,
      letterBody:
        "i tucked a dried fern leaf inside my coat pocket and forgot until tuesday. here is to another year of quiet detours and late dinners.",
      letterFont: "serif",
      music: {
        title: "mystery of love",
        artist: "sufjan stevens",
        url: "https://open.spotify.com/search/Sufjan%20Stevens",
        note: "for the quiet stretch after the rain stopped.",
        provider: "spotify",
      },
      notes: [],
      isPrivateUntilUnlock: true,
      sealedAt: offsetDate(-13),
      updatedAt: offsetDate(-13),
    }
  );
  db.media.push(
    {
      id: crypto.randomUUID(),
      capsuleId: c2Id,
      contributionId: c2UserContribId,
      ownerId: userId,
      kind: "photo",
      filename: "autumn-walk.jpg",
      mimeType: "image/jpeg",
      size: 1024000,
      caption: "mist settling into the pines around 4:30 pm.",
      storagePath: null,
      demoPath: "/demo/autumn-walk.jpg",
      isCover: true,
      createdAt: offsetDate(-14),
    },
    {
      id: crypto.randomUUID(),
      capsuleId: c2Id,
      contributionId: c2MayaContribId,
      ownerId: maya.id,
      kind: "photo",
      filename: "rainy-cafe.jpg",
      mimeType: "image/jpeg",
      size: 692000,
      caption: "maya's photo from the corner cafe on the drive home.",
      storagePath: null,
      demoPath: "/demo/rainy-cafe.jpg",
      isCover: false,
      createdAt: offsetDate(-13),
    }
  );
  db.contributors.push(
    {
      id: crypto.randomUUID(),
      capsuleId: c2Id,
      userId,
      email: "",
      displayName: lowerName,
      role: "owner",
      status: "contributed",
      joinedAt: offsetDate(-15),
    },
    {
      id: crypto.randomUUID(),
      capsuleId: c2Id,
      userId: maya.id,
      email: maya.email,
      displayName: maya.displayName,
      role: "contributor",
      status: "contributed",
      joinedAt: offsetDate(-14),
    }
  );

  // 3. opened past memory
  const c3Id = crypto.randomUUID();
  const c3ContribId = crypto.randomUUID();
  const c3PhotoId = crypto.randomUUID();
  db.capsules.push({
    id: c3Id,
    ownerId: userId,
    title: "rainy tuesday on 4th street",
    openingMessage: "a small afternoon kept for a day that feels too loud.",
    category: "field notes",
    milestoneType: "none",
    milestoneLabel: "",
    status: "opened",
    unlockAt: offsetDate(-40),
    sealedAt: offsetDate(-140),
    openedAt: offsetDate(-38),
    coverMediaId: null,
    coverDemoPath: "/demo/rainy-cafe.jpg",
    isCollaborative: false,
    visibilityMode: "private_envelopes",
    letterFont: "handwriting",
    isDemo: true,
    createdAt: offsetDate(-140),
    updatedAt: offsetDate(-38),
  });
  db.contributions.push({
    id: c3ContribId,
    capsuleId: c3Id,
    authorId: userId,
    authorName: lowerName,
    letterBody:
      "ducked out of the downpour into the little corner espresso bar and sat by the steamed-up glass for an hour with a notebook and no phone. watching the streetlamps blur through raindrops made the whole week slow down.",
    blocks: [
      {
        id: crypto.randomUUID(),
        type: "paragraph",
        text: "ducked out of the downpour into the little corner espresso bar and sat by the steamed-up glass for an hour with a notebook and no phone.",
      },
      {
        id: crypto.randomUUID(),
        type: "photo",
        mediaId: c3PhotoId,
        url: "/demo/rainy-cafe.jpg",
        caption: "fogged window glass just before dusk.",
      },
      {
        id: crypto.randomUUID(),
        type: "paragraph",
        text: "watching the streetlamps blur through raindrops made the whole week slow down. don't forget how good it felt to have nowhere else to be until six.",
      },
    ],
    letterFont: "handwriting",
    music: {
      title: "clair de lune",
      artist: "debussy",
      url: "https://open.spotify.com/search/Clair%20de%20Lune",
      note: "playing softly behind the counter.",
      provider: "spotify",
    },
    notes: [],
    isPrivateUntilUnlock: true,
    sealedAt: offsetDate(-140),
    updatedAt: offsetDate(-140),
  });
  db.media.push({
    id: c3PhotoId,
    capsuleId: c3Id,
    contributionId: c3ContribId,
    ownerId: userId,
    kind: "photo",
    filename: "rainy-cafe.jpg",
    mimeType: "image/jpeg",
    size: 692000,
    caption: "fogged window glass just before dusk.",
    storagePath: null,
    demoPath: "/demo/rainy-cafe.jpg",
    isCover: true,
    createdAt: offsetDate(-140),
  });
  db.contributors.push({
    id: crypto.randomUUID(),
    capsuleId: c3Id,
    userId,
    email: "",
    displayName: lowerName,
    role: "owner",
    status: "contributed",
    joinedAt: offsetDate(-140),
  });

  // 4. draft in progress
  const c4Id = crypto.randomUUID();
  const c4ContribId = crypto.randomUUID();
  db.capsules.push({
    id: c4Id,
    ownerId: userId,
    title: "notes from the desk",
    openingMessage: "to finish before the month closes.",
    category: "letters to myself",
    milestoneType: "none",
    milestoneLabel: "",
    status: "draft",
    unlockAt: offsetDate(180),
    sealedAt: null,
    openedAt: null,
    coverMediaId: null,
    coverDemoPath: "/demo/letters-table.jpg",
    isCollaborative: false,
    visibilityMode: "private_envelopes",
    letterFont: "serif",
    isDemo: true,
    createdAt: offsetDate(-3),
    updatedAt: nowIso,
  });
  db.contributions.push({
    id: c4ContribId,
    capsuleId: c4Id,
    authorId: userId,
    authorName: lowerName,
    letterBody:
      "three things i want to remember about this season before turning the page:\n1. the quiet mornings before anyone else wakes up.\n2. finishing the shelf by the window...",
    letterFont: "serif",
    music: null,
    notes: [],
    isPrivateUntilUnlock: true,
    sealedAt: null,
    updatedAt: nowIso,
  });
  db.media.push({
    id: crypto.randomUUID(),
    capsuleId: c4Id,
    contributionId: c4ContribId,
    ownerId: userId,
    kind: "photo",
    filename: "letters-table.jpg",
    mimeType: "image/jpeg",
    size: 729000,
    caption: "writing desk under the lamp.",
    storagePath: null,
    demoPath: "/demo/letters-table.jpg",
    isCover: true,
    createdAt: offsetDate(-3),
  });
  db.contributors.push({
    id: crypto.randomUUID(),
    capsuleId: c4Id,
    userId,
    email: "",
    displayName: lowerName,
    role: "owner",
    status: "joined",
    joinedAt: offsetDate(-3),
  });

  // Milestones
  db.milestones.push(
    {
      id: crypto.randomUUID(),
      ownerId: userId,
      title: "our third anniversary",
      date: offsetDateKey(21),
      type: "anniversary",
      recurringYearly: true,
      note: "open the shared autumn envelope together at dinner.",
      linkedCapsuleId: c2Id,
      isDemo: true,
      createdAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      ownerId: userId,
      title: "new year letter",
      date: `${new Date().getFullYear()}-12-31`,
      type: "new_year",
      recurringYearly: true,
      note: "write one honest page before midnight.",
      linkedCapsuleId: null,
      isDemo: true,
      createdAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      ownerId: userId,
      title: "spring exhibition",
      date: offsetDateKey(95),
      type: "custom",
      recurringYearly: false,
      note: "first prints framed.",
      linkedCapsuleId: null,
      isDemo: true,
      createdAt: nowIso,
    }
  );

  // Calendar Notes (including an "on this day" note from 1 year ago)
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  db.calendarNotes.push(
    {
      id: crypto.randomUUID(),
      ownerId: userId,
      date: toLocalDateKey(oneYearAgo),
      body: "bought a second-hand 35mm lens at the weekend market and promised myself i'd shoot one roll a month.",
      mood: "hopeful",
      songTitle: "bloom",
      songArtist: "the paper kites",
      isDemo: true,
      createdAt: oneYearAgo.toISOString(),
    },
    {
      id: crypto.randomUUID(),
      ownerId: userId,
      date: offsetDateKey(-2),
      body: "first cold evening of the month — stayed in with soup and sorted old prints on the rug.",
      mood: "calm",
      songTitle: "nights like this",
      songArtist: "kehlani",
      isDemo: true,
      createdAt: offsetDate(-2),
    }
  );
}

export function ensureDemoAccount(db: LocalDatabase) {
  let demo = db.users.find((u) => u.email === DEMO_EMAIL);
  if (!demo) {
    demo = {
      id: DEMO_USER_ID,
      email: DEMO_EMAIL,
      displayName: "sample",
      intro: "a quiet preview of how stories, voicemails, and capsules live here.",
      avatarMediaId: null,
      passwordHash: hashPassword(crypto.randomBytes(16).toString("hex")),
      theme: { ...DEFAULT_THEME_CONFIG },
      customCategories: [...DEFAULT_CATEGORIES],
      notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
      createdAt: offsetDate(-160),
    };
    db.users.push(demo);
    seedDemoWorldForUser(db, demo.id, "you");
  } else {
    const demoId = demo.id;
    demo.displayName = "sample";
    demo.intro =
      "a quiet preview of how stories, voicemails, and capsules live here.";
    if (db.capsules.filter((c) => c.ownerId === demoId).length === 0) {
      seedDemoWorldForUser(db, demoId, "you");
    }
  }
  return demo;
}
