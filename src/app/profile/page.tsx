"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Download, LogOut, Plus, Trash2, X } from "lucide-react";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { PipMascot } from "@/components/mascot/pip-mascot";
import { useAuth } from "@/components/providers/auth-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { usePets } from "@/components/pets/pet-context";
import {
  getPetColorName,
  PET_COLOR_OPTIONS,
  PET_SPECIES_META,
  PetSprite,
} from "@/components/pets/pet-sprite";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { WRITING_FONTS } from "@/lib/writing-fonts";
import type {
  CapsuleView,
  NotificationPrefs,
  PersonalBaseTone,
  PetSpecies,
  ThemeConfig,
  ThemePreset,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const THEME_DESCRIPTIONS: {
  id: ThemePreset;
  name: string;
  desc: string;
  swatches: [string, string, string];
}[] = [
  {
    id: "midnight",
    name: "midnight",
    desc: "matte dark charcoal, muted olive, warm stone, soft off-white.",
    swatches: ["#121211", "#8c9680", "#e6e4de"],
  },
  {
    id: "warm-paper",
    name: "warm paper",
    desc: "cream parchment, soft linen, dark espresso ink.",
    swatches: ["#f6f2ea", "#787066", "#24201c"],
  },
  {
    id: "soft-pastel",
    name: "soft pastel",
    desc: "light alabaster, sage, muted stone.",
    swatches: ["#f8f6f3", "#6e8276", "#232625"],
  },
  {
    id: "monochrome",
    name: "monochrome",
    desc: "black, white, and silver-gelatin contrast.",
    swatches: ["#fafafa", "#6c6c6a", "#141414"],
  },
  {
    id: "personal",
    name: "personal",
    desc: "choose your own base tone, accent colour, and film grain.",
    swatches: ["#121211", "#8c9680", "#b47e76"],
  },
];

const PIGMENT_SWATCHES = [
  "#8c9680",
  "#9e7b66",
  "#6e8276",
  "#b47e76",
  "#6f7a80",
  "#a68a64",
  "#e6e4de",
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading, hasDemoItems, refresh, logout } = useAuth();
  const { triggerReplayTour } = usePets();
  const { theme, setTheme } = useTheme();

  const [displayNameOverride, setDisplayName] = useState<string | null>(null);
  const [introOverride, setIntro] = useState<string | null>(null);
  const [categoriesOverride, setCategories] = useState<string[] | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [notifPrefsOverride, setNotifPrefs] =
    useState<NotificationPrefs | null>(null);

  const displayName = displayNameOverride ?? user?.displayName ?? "";
  const intro = introOverride ?? user?.intro ?? "";
  const categories = categoriesOverride ?? user?.customCategories ?? [];
  const notifPrefs = notifPrefsOverride ??
    user?.notificationPrefs ?? {
      openingReminders: true,
      collaborationUpdates: true,
      invitationAlerts: true,
      dailyResurfacing: true,
    };

  const [capsules, setCapsules] = useState<CapsuleView[]>([]);
  const [notesCount, setNotesCount] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      fetch("/api/capsules", { cache: "no-store" }),
      fetch("/api/calendar-notes", { cache: "no-store" }),
    ])
      .then(async ([cRes, nRes]) => {
        if (cRes.ok) {
          const d = (await cRes.json()) as { capsules: CapsuleView[] };
          setCapsules(d.capsules ?? []);
        }
        if (nRes.ok) {
          const d = (await nRes.json()) as { notes: unknown[] };
          setNotesCount(d.notes?.length ?? 0);
        }
      })
      .catch(() => {});
  }, [user]);

  const showSaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2400);
  };

  const patchProfile = async (
    payload: Record<string, unknown>,
    notice = "saved"
  ) => {
    setBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await refresh();
        showSaved(notice);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarUpload = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", "avatar");
    const res = await fetch("/api/media", { method: "POST", body: fd });
    if (res.ok) {
      const d = (await res.json()) as { media: { id: string } };
      await patchProfile({ avatarMediaId: d.media.id }, "photo updated");
    }
  };

  const updateAndPersistTheme = async (patch: Partial<ThemeConfig>) => {
    const next = { ...theme, ...patch };
    setTheme(next);
    await patchProfile({ theme: next }, "theme updated");
  };

  const addCategory = async () => {
    const trimmed = newCategory.trim().toLowerCase();
    if (!trimmed || categories.includes(trimmed)) return;
    const next = [...categories, trimmed];
    setCategories(next);
    setNewCategory("");
    await patchProfile({ customCategories: next }, "collection added");
  };

  const removeCategory = async (cat: string) => {
    if (categories.length <= 1) return;
    const next = categories.filter((c) => c !== cat);
    setCategories(next);
    await patchProfile({ customCategories: next }, "collections updated");
  };

  const handleToggleDemo = async (action: "seed" | "clear") => {
    setBusy(true);
    try {
      await fetch("/api/profile/seed-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      await refresh();
      showSaved(
        action === "seed" ? "sample memories added" : "sample memories removed"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    const res = await fetch("/api/profile", { method: "DELETE" });
    if (res.ok) {
      await refresh();
      router.push("/");
    }
  };

  if (loading) {
    return (
      <EditorialShell>
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 text-sm text-[var(--tc-muted)] tc-lower">
          loading...
        </div>
      </EditorialShell>
    );
  }

  if (!user) {
    return (
      <EditorialShell>
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 space-y-4 tc-lower">
          <h1 className="font-serif text-3xl">you &amp; settings</h1>
          <p className="text-sm text-[var(--tc-muted)]">
            sign in to customise your space, theme, and reminders.
          </p>
          <Link
            href="/auth?next=/profile"
            className="inline-block px-5 py-2 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
          >
            enter
          </Link>
        </div>
      </EditorialShell>
    );
  }

  if (user.isDemoAccount) {
    return (
      <EditorialShell>
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 space-y-5 tc-lower">
          <h1 className="font-serif text-4xl tracking-tight">
            this is a sample preview.
          </h1>
          <p className="text-sm text-[var(--tc-muted)] leading-relaxed max-w-md">
            account settings, private themes, post-quantum vault keys, and custom
            companions belong to your own space.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push("/auth");
              }}
              className="px-6 py-2.5 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 transition-opacity cursor-pointer"
            >
              create your space
            </button>
            <Link
              href="/"
              className="text-sm text-[var(--tc-muted)] hover:text-[var(--tc-ink)] underline underline-offset-4"
            >
              back to sample
            </Link>
          </div>
        </div>
      </EditorialShell>
    );
  }

  const sealedCount = capsules.filter((c) => c.capsule.status === "sealed").length;
  const openedCount = capsules.filter((c) => c.capsule.status === "opened").length;
  const readyCount = capsules.filter(
    (c) => c.capsule.status === "sealed" && c.isUnlockable
  ).length;

  return (
    <EditorialShell>
      <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-12 tc-lower">
        <header className="flex items-end justify-between gap-4 pb-5 hairline-b">
          <div className="space-y-1">
            <h1 className="font-serif text-4xl tracking-tight">
              {user.displayName}
            </h1>
            <p className="text-xs text-[var(--tc-muted)]">
              {sealedCount} sealed · {readyCount} ready · {openedCount} opened · {notesCount} calendar notes
            </p>
          </div>
          <div className="flex items-center gap-3">
            {savedNotice && (
              <span className="text-xs text-[var(--tc-accent)]">
                {savedNotice}
              </span>
            )}
            <PipMascot size="sm" showWhisper={false} />
          </div>
        </header>

        {/* Identity */}
        <section className="space-y-6 pb-8 hairline-b">
          <h2 className="font-serif text-2xl">about you</h2>

          <div className="flex flex-col sm:flex-row gap-6 items-start">
            <div className="flex flex-col items-center gap-2">
              <div className="w-20 h-20 rounded-full overflow-hidden bg-[var(--tc-elevated)] border border-[var(--tc-hairline-strong)] flex items-center justify-center">
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.displayName}
                    className="w-full h-full object-cover editorial-photo"
                  />
                ) : (
                  <span className="font-serif text-2xl text-[var(--tc-muted)]">
                    {user.displayName.slice(0, 1).toLowerCase()}
                  </span>
                )}
              </div>
              <label className="inline-flex items-center gap-1 text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer">
                <Camera className="w-3 h-3" />
                <span>photo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleAvatarUpload(f);
                  }}
                />
              </label>
            </div>

            <div className="flex-1 w-full space-y-4">
              <label className="block space-y-1">
                <span className="text-xs text-[var(--tc-muted)]">name</span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-transparent py-1.5 hairline-b text-base focus:outline-none focus:border-[var(--tc-ink)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[var(--tc-muted)]">
                  short line
                </span>
                <input
                  type="text"
                  value={intro}
                  onChange={(e) => setIntro(e.target.value)}
                  placeholder="something about this season"
                  className="w-full bg-transparent py-1.5 hairline-b text-sm focus:outline-none focus:border-[var(--tc-ink)]"
                />
              </label>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void patchProfile({ displayName, intro }, "saved")
                }
                className="px-5 py-1.5 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] cursor-pointer"
              >
                save
              </button>
            </div>
          </div>

          {/* Custom collections */}
          <div className="space-y-3 pt-2">
            <span className="text-xs text-[var(--tc-muted)] block">
              collections
            </span>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs hairline"
                >
                  <span>{cat}</span>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      aria-label={`remove ${cat}`}
                      onClick={() => void removeCategory(cat)}
                      className="text-[var(--tc-muted)] hover:text-[#d9776c] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 max-w-xs">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addCategory();
                  }
                }}
                placeholder="add collection (e.g. polaroids)"
                className="flex-1 bg-transparent py-1 hairline-b text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void addCategory()}
                className="inline-flex items-center gap-1 text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>add</span>
              </button>
            </div>
          </div>
        </section>

        {/* Themes */}
        <section className="space-y-5 pb-8 hairline-b">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl">theme</h2>
            <p className="text-xs text-[var(--tc-muted)]">
              changes paper tones, typography contrast, and photographic grading.
            </p>
          </div>

          <div className="divide-y divide-[var(--tc-hairline)]">
            {THEME_DESCRIPTIONS.map((item) => {
              const active = theme.preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void updateAndPersistTheme({ preset: item.id })}
                  className={cn(
                    "w-full py-3.5 px-3 rounded-lg flex items-center justify-between gap-4 text-left transition-colors cursor-pointer",
                    active
                      ? "bg-[var(--tc-elevated)]"
                      : "hover:bg-[var(--tc-elevated)]/40"
                  )}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2.5">
                      <span className="font-serif text-xl">{item.name}</span>
                      {active && (
                        <span className="text-xs text-[var(--tc-accent)]">
                          active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--tc-muted)]">{item.desc}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="w-4 h-4 rounded-full border border-[var(--tc-hairline-strong)]"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-xl bg-[var(--tc-elevated)]/50 hairline space-y-4">
            {theme.preset === "personal" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <span className="text-xs text-[var(--tc-muted)] block">
                    base tone
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ["midnight-dark", "dark"],
                        ["warm-light", "warm"],
                        ["paper-neutral", "paper"],
                      ] as [PersonalBaseTone, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          void updateAndPersistTheme({ personalBase: id })
                        }
                        className={cn(
                          "px-3 py-1 text-xs rounded-full hairline cursor-pointer",
                          theme.personalBase === id
                            ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] border-transparent"
                            : "text-[var(--tc-muted)]"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs text-[var(--tc-muted)] block">
                    accent
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {PIGMENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`accent ${hex}`}
                        onClick={() =>
                          void updateAndPersistTheme({ personalAccent: hex })
                        }
                        className={cn(
                          "w-5 h-5 rounded-full cursor-pointer border-2",
                          theme.personalAccent === hex
                            ? "border-[var(--tc-ink)] scale-110"
                            : "border-transparent"
                        )}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="custom accent"
                      value={theme.personalAccent}
                      onChange={(e) =>
                        void updateAndPersistTheme({
                          personalAccent: e.target.value,
                        })
                      }
                      className="w-6 h-6 bg-transparent cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <label className="space-y-1.5 block">
                <div className="flex justify-between text-xs text-[var(--tc-muted)]">
                  <span>film grain</span>
                  <span>{Math.round(theme.grainIntensity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.08}
                  step={0.01}
                  value={theme.grainIntensity}
                  onChange={(e) =>
                    void updateAndPersistTheme({
                      grainIntensity: Number(e.target.value),
                    })
                  }
                  className="w-full"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs text-[var(--tc-muted)] block">
                  default writing font
                </span>
                <div className="flex flex-wrap gap-2">
                  {WRITING_FONTS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        void updateAndPersistTheme({ defaultLetterFont: f.id })
                      }
                      className={cn(
                        "px-3 py-1 text-xs rounded-full hairline cursor-pointer",
                        f.className,
                        theme.defaultLetterFont === f.id
                          ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] border-transparent"
                          : "text-[var(--tc-muted)]"
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Roaming pets */}
        <ProfilePetsSection />

        {/* Reminders */}
        <section className="space-y-3 pb-8 hairline-b">
          <h2 className="font-serif text-2xl">reminders</h2>
          <div className="divide-y divide-[var(--tc-hairline)]">
            {(
              [
                [
                  "openingReminders",
                  "opening reminders",
                  "when a sealed capsule date arrives or draws near.",
                ],
                [
                  "collaborationUpdates",
                  "shared updates",
                  "when someone seals their envelope in a shared capsule.",
                ],
                [
                  "invitationAlerts",
                  "invitations",
                  "new invitations to shared capsules.",
                ],
                [
                  "dailyResurfacing",
                  "memory resurfacing",
                  "show a past photo, letter, or song on home.",
                ],
              ] as [keyof NotificationPrefs, string, string][]
            ).map(([key, label, hint]) => (
              <label
                key={key}
                className="py-3.5 flex items-center justify-between gap-4 cursor-pointer"
              >
                <div>
                  <p className="text-sm">{label}</p>
                  <p className="text-xs text-[var(--tc-muted)]">{hint}</p>
                </div>
                <input
                  type="checkbox"
                  checked={notifPrefs[key]}
                  onChange={(e) => {
                    const next = { ...notifPrefs, [key]: e.target.checked };
                    setNotifPrefs(next);
                    void patchProfile({ notificationPrefs: next }, "saved");
                  }}
                />
              </label>
            ))}
          </div>
        </section>

        {/* Privacy, Data & Account */}
        <section className="space-y-4 pb-8">
          <h2 className="font-serif text-2xl">privacy &amp; account</h2>
          <div className="divide-y divide-[var(--tc-hairline)]">
            <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm">sample memories</p>
                <p className="text-xs text-[var(--tc-muted)]">
                  tagged separately from your own stories and removable anytime.
                </p>
              </div>
              {hasDemoItems ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleDemo("clear")}
                  className="px-4 py-1.5 text-xs rounded-full hairline hover:border-[#d9776c] cursor-pointer"
                >
                  clear samples
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleDemo("seed")}
                  className="px-4 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                >
                  add samples
                </button>
              )}
            </div>

            <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm">export your archive</p>
                <p className="text-xs text-[var(--tc-muted)]">
                  download a json copy of your unlocked stories and calendar notes.
                </p>
              </div>
              <a
                href="/api/profile/export"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>export json</span>
              </a>
            </div>

            <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm">post-quantum vault protection</p>
                <p className="text-xs text-[var(--tc-muted)] mt-0.5">
                  {user.security?.kemAlgorithm ?? "ML-KEM-768 + X25519 (NIST FIPS 203)"} ·{" "}
                  {user.security?.cipherAlgorithm ?? "AES-256-GCM + HKDF-SHA-512"} ·{" "}
                  {user.security?.signatureAlgorithm ?? "ML-DSA-65 (NIST FIPS 204)"}
                </p>
                {user.security?.keyFingerprint && (
                  <p className="text-[11px] text-[var(--tc-slate)] mt-1 font-mono">
                    isolated account key: {user.security.keyFingerprint}
                  </p>
                )}
              </div>
              <span className="px-3 py-1 rounded-full text-xs border border-[var(--tc-hairline-strong)] text-[var(--tc-ink)]">
                active
              </span>
            </div>

            <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm">guided tour</p>
                <p className="text-xs text-[var(--tc-muted)]">
                  let your companion walk through each section of your space again.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerReplayTour();
                  router.push("/");
                }}
                className="px-4 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
              >
                replay guide
              </button>
            </div>

            <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm">switch or create another account</p>
                <p className="text-xs text-[var(--tc-muted)]">
                  each account has its own encrypted vault, capsules, and companions ({user.email}).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    router.push("/auth");
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                >
                  <span>switch / new account</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    router.push("/");
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>sign out</span>
                </button>
              </div>
            </div>

            <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm text-[#d9776c]">delete account</p>
                <p className="text-xs text-[var(--tc-muted)]">
                  permanently delete your profile, capsules, and vault media.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(true)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-full border border-[#9b3b34]/50 text-[#d9776c] hover:bg-[#9b3b34] hover:text-white transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>delete</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmDeleteAccount}
        title="delete your account?"
        description="all your capsules, voicemails, photos, and calendar notes will be permanently erased."
        confirmLabel="delete forever"
        destructive
        onConfirm={handleDeleteAccount}
        onClose={() => setConfirmDeleteAccount(false)}
      />
    </EditorialShell>
  );
}

const PROFILE_SPECIES: PetSpecies[] = ["cat", "bunny", "fox", "puppy", "bird"];

function ProfilePetsSection() {
  const {
    pets,
    petsEnabled,
    setPetsEnabled,
    addPet,
    togglePet,
    renamePet,
    updatePetColor,
    removePet,
    triggerGather,
    triggerStirDrama,
  } = usePets();
  const [newSpecies, setNewSpecies] = useState<PetSpecies>("bunny");
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(PET_COLOR_OPTIONS[1].hex);
  const [recentPetId, setRecentPetId] = useState<string | null>(null);
  const [adoptPulse, setAdoptPulse] = useState(false);
  const recentTimerRef = useRef<number | null>(null);
  const adoptPulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (recentTimerRef.current) window.clearTimeout(recentTimerRef.current);
      if (adoptPulseTimerRef.current) window.clearTimeout(adoptPulseTimerRef.current);
    };
  }, []);

  function pulseAdoptPreview() {
    setAdoptPulse(true);
    if (adoptPulseTimerRef.current) window.clearTimeout(adoptPulseTimerRef.current);
    adoptPulseTimerRef.current = window.setTimeout(() => {
      setAdoptPulse(false);
    }, 800);
  }

  async function handleExistingColor(petId: string, hex: string) {
    setRecentPetId(petId);
    if (recentTimerRef.current) window.clearTimeout(recentTimerRef.current);
    recentTimerRef.current = window.setTimeout(() => {
      setRecentPetId(null);
    }, 1100);
    await updatePetColor(petId, hex);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (pets.length >= 6) return;
    await addPet({
      species: newSpecies,
      name: newName.trim() || undefined,
      color: newColor,
    });
    setNewName("");
  }

  return (
    <section className="space-y-5 pb-10 hairline-b">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl">roaming pets</h2>
          <p className="text-xs text-[var(--tc-muted)] mt-1">
            tiny companions that walk along your words, hang from edges, jump across curves, and react when you pet or drag them.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {petsEnabled && pets.some((p) => p.enabled) && (
            <button
              type="button"
              onClick={triggerGather}
              className="px-3 py-1 rounded-full text-xs hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)] hover:border-[var(--tc-ink)] cursor-pointer"
            >
              drop onto page
            </button>
          )}
          {petsEnabled && pets.filter((p) => p.enabled).length >= 2 && (
            <button
              type="button"
              onClick={triggerStirDrama}
              className="px-3 py-1 rounded-full text-xs hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)] hover:border-[var(--tc-ink)] cursor-pointer"
            >
              stir drama
            </button>
          )}
          <button
            type="button"
            onClick={() => void setPetsEnabled(!petsEnabled)}
            className={cn(
              "px-3.5 py-1 rounded-full text-xs border transition-colors cursor-pointer",
              petsEnabled
                ? "border-[var(--tc-ink)] bg-[var(--tc-surface)] text-[var(--tc-ink)]"
                : "border-[var(--tc-hairline-strong)] text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
            )}
          >
            {petsEnabled ? "roaming on" : "roaming off"}
          </button>
        </div>
      </div>

      {/* Existing pets */}
      <div className="divide-y divide-[var(--tc-hairline)]">
        {pets.length === 0 ? (
          <p className="py-4 text-xs text-[var(--tc-muted)]">
            none adopted yet — invite a tiny cat, bunny, fox, puppy, or bird below.
          </p>
        ) : (
          pets.map((pet) => {
            const isRecent = recentPetId === pet.id;
            return (
              <div
                key={pet.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PetSprite
                    species={pet.species}
                    pose={
                      isRecent
                        ? "happy"
                        : petsEnabled && pet.enabled
                        ? "happy"
                        : "sleeping"
                    }
                    color={pet.color}
                    emotion={isRecent ? "♥" : null}
                    size={32}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        defaultValue={pet.name}
                        onBlur={(e) => {
                          if (e.target.value.trim() && e.target.value.trim() !== pet.name) {
                            void renamePet(pet.id, e.target.value);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            (e.currentTarget as HTMLInputElement).blur();
                          }
                        }}
                        aria-label={`name for ${pet.species}`}
                        maxLength={24}
                        className="w-28 bg-transparent border-b border-transparent focus:border-[var(--tc-hairline-strong)] focus:outline-none text-sm text-[var(--tc-ink)]"
                      />
                      <span className="text-xs text-[var(--tc-muted)]">
                        {pet.species} · {PET_SPECIES_META[pet.species].note}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--tc-slate)]">
                      coat: {getPetColorName(pet.color)}
                      {isRecent ? " · updated" : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    {PET_COLOR_OPTIONS.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.name}
                        aria-label={`tint ${pet.name} ${swatch.name}`}
                        onClick={() => void handleExistingColor(pet.id, swatch.hex)}
                        className={cn(
                          "w-4 h-4 rounded-full cursor-pointer border transition-transform",
                          pet.color.toLowerCase() === swatch.hex.toLowerCase()
                            ? "border-[var(--tc-ink)] scale-110"
                            : "border-transparent opacity-75 hover:opacity-100"
                        )}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void togglePet(pet.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-xs border cursor-pointer transition-colors",
                      pet.enabled
                        ? "border-[var(--tc-hairline-strong)] text-[var(--tc-ink)]"
                        : "border-transparent text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                    )}
                  >
                    {pet.enabled ? "awake" : "napping"}
                  </button>
                  <button
                    type="button"
                    aria-label={`remove ${pet.name}`}
                    onClick={() => void removePet(pet.id)}
                    className="p-1 text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add new companion */}
      {pets.length < 6 && (
        <form
          onSubmit={handleAdd}
          className="pt-3 flex flex-col gap-3 border-t border-[var(--tc-hairline)]"
        >
          {/* Live companion preview */}
          <div className="flex items-center gap-3 rounded-xl bg-[var(--tc-surface)] border border-[var(--tc-hairline)] px-3 py-2.5 max-w-md">
            <PetSprite
              species={newSpecies}
              pose={adoptPulse ? "happy" : "idle"}
              color={newColor}
              emotion={adoptPulse ? "♥" : null}
              size={44}
            />
            <div className="min-w-0">
              <p className="text-sm text-[var(--tc-ink)] truncate">
                {newName.trim() || PET_SPECIES_META[newSpecies].suggestedNames[0]} · {newSpecies}
              </p>
              <p className="text-xs text-[var(--tc-muted)]">
                coat color: {getPetColorName(newColor)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {PROFILE_SPECIES.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => {
                  setNewSpecies(sp);
                  pulseAdoptPreview();
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border transition-colors cursor-pointer",
                  newSpecies === sp
                    ? "border-[var(--tc-ink)] bg-[var(--tc-surface)] text-[var(--tc-ink)]"
                    : "border-[var(--tc-hairline-strong)] text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                )}
              >
                <PetSprite
                  species={sp}
                  pose={newSpecies === sp ? "happy" : "idle"}
                  color={newColor}
                  size={18}
                />
                <span>{PET_SPECIES_META[sp].label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`name (e.g. ${PET_SPECIES_META[newSpecies].suggestedNames[0]})`}
              maxLength={24}
              className="flex-1 min-w-[180px] bg-transparent border-b border-[var(--tc-hairline-strong)] py-1.5 text-sm text-[var(--tc-ink)] placeholder:text-[var(--tc-muted)] focus:outline-none focus:border-[var(--tc-ink)]"
            />
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[var(--tc-muted)] mr-1">coat color</span>
              {PET_COLOR_OPTIONS.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.name}
                  aria-label={`select coat color ${swatch.name}`}
                  onClick={() => {
                    setNewColor(swatch.hex);
                    pulseAdoptPreview();
                  }}
                  className={cn(
                    "w-4 h-4 rounded-full cursor-pointer border transition-transform",
                    newColor.toLowerCase() === swatch.hex.toLowerCase()
                      ? "border-[var(--tc-ink)] scale-110"
                      : "border-transparent opacity-80 hover:opacity-100"
                  )}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] text-xs cursor-pointer hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>adopt pet</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
