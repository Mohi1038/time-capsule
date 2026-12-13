export type ThemePreset =
  | "midnight"
  | "warm-paper"
  | "soft-pastel"
  | "monochrome"
  | "personal";

export type PersonalBaseTone = "midnight-dark" | "warm-light" | "paper-neutral";
export type LetterFont =
  | "serif"
  | "editorial"
  | "sans"
  | "typewriter"
  | "handwriting"
  | "note";
export type EntryKind = "journal" | "capsule";

export interface ThemeConfig {
  preset: ThemePreset;
  personalAccent: string;
  personalBase: PersonalBaseTone;
  grainIntensity: number; // 0 to 0.08
  defaultLetterFont: LetterFont;
}

export interface NotificationPrefs {
  openingReminders: boolean;
  collaborationUpdates: boolean;
  invitationAlerts: boolean;
  dailyResurfacing: boolean;
}

export type PetSpecies = "cat" | "bunny" | "fox" | "puppy" | "bird";

export interface PetCompanion {
  id: string;
  name: string;
  species: PetSpecies;
  color: string;
  enabled: boolean;
  createdAt: string;
}

export interface UserSecurityInfo {
  kemAlgorithm: string;
  cipherAlgorithm: string;
  signatureAlgorithm: string;
  keyFingerprint: string;
  vaultEncrypted: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  intro: string;
  avatarMediaId: string | null;
  avatarUrl?: string | null;
  theme: ThemeConfig;
  customCategories: string[];
  notificationPrefs: NotificationPrefs;
  pets?: PetCompanion[];
  petsEnabled?: boolean;
  isDemoAccount?: boolean;
  security?: UserSecurityInfo;
  createdAt: string;
}

export type MilestoneType =
  | "none"
  | "birthday"
  | "anniversary"
  | "graduation"
  | "new_year"
  | "custom";

export type CapsuleStatus = "draft" | "sealed" | "opened";
export type VisibilityMode = "private_envelopes" | "shared_open";

export type MusicProvider =
  | "spotify"
  | "apple"
  | "youtube"
  | "soundcloud"
  | "other";

export interface MusicAttachment {
  title: string;
  artist: string;
  url: string;
  note: string;
  provider: MusicProvider;
  artworkUrl?: string;
  previewUrl?: string;
}

export type StoryBlock =
  | { id: string; type: "paragraph"; text: string }
  | { id: string; type: "photo"; mediaId: string; url?: string; caption?: string }
  | { id: string; type: "audio"; mediaId: string; url?: string; caption?: string }
  | { id: string; type: "video"; mediaId: string; url?: string; caption?: string }
  | {
      id: string;
      type: "song";
      title: string;
      artist: string;
      url: string;
      note: string;
      provider?: MusicProvider;
      artworkUrl?: string;
      previewUrl?: string;
    }
  | { id: string; type: "file"; mediaId: string; filename: string; url?: string }
  | { id: string; type: "divider" };

export interface CapsuleContribution {
  id: string;
  capsuleId: string;
  authorId: string;
  authorName: string;
  letterBody: string;
  blocks?: StoryBlock[];
  letterFont: LetterFont;
  music: MusicAttachment | null;
  notes: string[];
  isPrivateUntilUnlock: boolean;
  sealedAt: string | null;
  updatedAt: string;
}

export type MediaKind = "photo" | "audio" | "video" | "file" | "avatar";

export interface CapsuleMedia {
  id: string;
  capsuleId: string | null;
  contributionId: string | null;
  ownerId: string;
  kind: MediaKind;
  filename: string;
  mimeType: string;
  size: number;
  caption: string;
  storagePath: string | null;
  demoPath: string | null;
  isCover: boolean;
  createdAt: string;
  /** Hydrated signed URL returned by API when authorized */
  url?: string;
}

export interface CapsuleContributor {
  id: string;
  capsuleId: string;
  userId: string;
  email: string;
  displayName: string;
  role: "owner" | "contributor";
  status: "invited" | "joined" | "contributed";
  joinedAt: string;
}

export interface CapsuleInvitation {
  id: string;
  capsuleId: string;
  token: string;
  invitedEmail: string | null;
  createdBy: string;
  permission: "contribute_private" | "contribute_shared";
  expiresAt: string;
  acceptedBy: string | null;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface Capsule {
  id: string;
  ownerId: string;
  title: string;
  openingMessage: string;
  category: string;
  milestoneType: MilestoneType;
  milestoneLabel: string;
  status: CapsuleStatus;
  entryKind?: EntryKind;
  unlockAt: string;
  sealedAt: string | null;
  openedAt: string | null;
  coverMediaId: string | null;
  coverDemoPath: string | null;
  isCollaborative: boolean;
  visibilityMode: VisibilityMode;
  letterFont: LetterFont;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CapsuleView {
  capsule: Capsule;
  ownerName: string;
  coverUrl: string | null;
  isLocked: boolean;
  isUnlockable: boolean;
  myRole: "owner" | "contributor";
  contributors: CapsuleContributor[];
  invitations: CapsuleInvitation[];
  /** Only populated when unlocked, or draft, or user's own editable contribution */
  contributions: CapsuleContribution[];
  media: CapsuleMedia[];
  myContribution: CapsuleContribution | null;
  myMedia: CapsuleMedia[];
  contentSummary: {
    contributorCount: number;
    contributedCount: number;
    photoCount: number;
    audioCount: number;
    videoCount: number;
    hasMusic: boolean;
  };
}

export interface Milestone {
  id: string;
  ownerId: string;
  title: string;
  date: string; // YYYY-MM-DD
  type: Exclude<MilestoneType, "none">;
  recurringYearly: boolean;
  note: string;
  linkedCapsuleId: string | null;
  isDemo?: boolean;
  createdAt: string;
}

export interface CalendarNote {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  body: string;
  mood: string;
  songTitle: string;
  songArtist: string;
  audioMediaId?: string | null;
  audioUrl?: string | null;
  isDemo?: boolean;
  createdAt: string;
}

export type NotificationType =
  | "unlock_ready"
  | "unlock_upcoming"
  | "invite_received"
  | "collaborator_contributed"
  | "contribution_reminder";

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string;
  readAt: string | null;
  createdAt: string;
}

export interface ResurfacedMemory {
  kind: "photo" | "letter" | "music" | "audio" | "note";
  id: string;
  capsuleId?: string;
  capsuleTitle: string;
  date: string;
  excerpt: string;
  mediaUrl?: string;
  caption?: string;
  music?: MusicAttachment | null;
  authorName?: string;
}

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  preset: "midnight",
  personalAccent: "#8c9680",
  personalBase: "midnight-dark",
  grainIntensity: 0.02,
  defaultLetterFont: "serif",
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  openingReminders: true,
  collaborationUpdates: true,
  invitationAlerts: true,
  dailyResurfacing: true,
};

export const DEFAULT_CATEGORIES = [
  "letters to myself",
  "between us",
  "field notes",
  "milestones",
  "soundtracks",
];

export const DEFAULT_PETS: PetCompanion[] = [
  {
    id: "pet-mochi",
    name: "mochi",
    species: "cat",
    color: "#8c9680",
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];
