"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, Feather, Mic } from "lucide-react";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { PipMascot } from "@/components/mascot/pip-mascot";
import { useAuth } from "@/components/providers/auth-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { EditorialAudioPlayer } from "@/components/ui/editorial-audio-player";
import { VoicemailRecorder } from "@/components/ui/voicemail-recorder";
import { SongCard } from "@/components/ui/song-card";
import type {
  CapsuleView,
  Milestone,
  ResurfacedMemory,
  ThemePreset,
} from "@/lib/types";
import {
  formatLongDate,
  formatRelativeUnlock,
  formatShortDate,
  toLocalDateKey,
} from "@/lib/utils";

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "late night";
  if (h < 12) return "good morning";
  if (h < 17) return "good afternoon";
  return "good evening";
}

export default function HomePage() {
  const router = useRouter();
  const { user, loading, refresh, enterDemo } = useAuth();
  const { theme, updateTheme } = useTheme();

  const [capsules, setCapsules] = useState<CapsuleView[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [resurfaced, setResurfaced] = useState<ResurfacedMemory | null>(null);
  const [fetching, setFetching] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Quick inline today capture (story or voicemail straight onto today's calendar)
  const [quickNote, setQuickNote] = useState("");
  const [quickSaved, setQuickSaved] = useState<string | null>(null);
  const [showVoicemail, setShowVoicemail] = useState(false);

  // Empty-world quick personalisation
  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftIntro, setDraftIntro] = useState<string | null>(null);
  const effectiveDraftName = draftName ?? user?.displayName ?? "";
  const effectiveDraftIntro = draftIntro ?? user?.intro ?? "";

  const loadWorld = useCallback(async () => {
    if (!user) return;
    setFetching(true);
    try {
      const [capRes, calRes, resRes] = await Promise.all([
        fetch("/api/capsules", { cache: "no-store" }),
        fetch(`/api/calendar?year=${new Date().getFullYear()}`, {
          cache: "no-store",
        }),
        fetch("/api/resurface", { cache: "no-store" }),
      ]);
      if (capRes.ok) {
        const d = (await capRes.json()) as { capsules: CapsuleView[] };
        setCapsules(d.capsules ?? []);
      }
      if (calRes.ok) {
        const d = (await calRes.json()) as { milestones: Milestone[] };
        setMilestones(d.milestones ?? []);
      }
      if (resRes.ok) {
        const d = (await resRes.json()) as { memory: ResurfacedMemory | null };
        setResurfaced(d.memory ?? null);
      }
    } finally {
      setFetching(false);
    }
  }, [user]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadWorld();
    }, 0);
    return () => clearTimeout(id);
  }, [loadWorld]);

  const handleSaveQuickVoicemail = async (
    file: File | Blob,
    filename?: string
  ) => {
    if (user?.isDemoAccount) {
      setShowVoicemail(false);
      setQuickSaved("sample preview is read-only — create your own space to save.");
      setTimeout(() => setQuickSaved(null), 3200);
      return;
    }
    setBusyAction(true);
    try {
      const fd = new FormData();
      if (file instanceof File) {
        fd.append("file", file);
      } else {
        fd.append("file", file, filename || `voicemail-${Date.now()}.webm`);
      }
      fd.append("kind", "audio");
      const upRes = await fetch("/api/media", { method: "POST", body: fd });
      if (upRes.ok) {
        const upData = (await upRes.json()) as { media: { id: string } };
        await fetch("/api/calendar-notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date: toLocalDateKey(new Date()),
            body: quickNote.trim() || "voice note from today",
            audioMediaId: upData.media.id,
          }),
        });
        setQuickNote("");
        setShowVoicemail(false);
        setQuickSaved("voicemail pinned to today on your calendar.");
        setTimeout(() => setQuickSaved(null), 3200);
        void loadWorld();
      }
    } finally {
      setBusyAction(false);
    }
  };

  const resurfaceAnother = async () => {
    const exclude = resurfaced?.id
      ? `?exclude=${encodeURIComponent(resurfaced.id)}`
      : "";
    const res = await fetch(`/api/resurface${exclude}`, { cache: "no-store" });
    if (res.ok) {
      const d = (await res.json()) as { memory: ResurfacedMemory | null };
      setResurfaced(d.memory ?? null);
    }
  };

  const handleSaveTodayNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickNote.trim()) return;
    if (user?.isDemoAccount) {
      setQuickNote("");
      setQuickSaved("sample preview is read-only — create your own space to save.");
      setTimeout(() => setQuickSaved(null), 3200);
      return;
    }
    setBusyAction(true);
    try {
      const res = await fetch("/api/calendar-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: toLocalDateKey(new Date()),
          body: quickNote.trim(),
        }),
      });
      if (res.ok) {
        setQuickNote("");
        setQuickSaved("saved to today on your calendar.");
        setTimeout(() => setQuickSaved(null), 3000);
        void loadWorld();
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleSeedDemo = async () => {
    setBusyAction(true);
    try {
      await fetch("/api/profile/seed-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed" }),
      });
      await refresh();
      await loadWorld();
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveOnboardingIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: effectiveDraftName.trim() || user?.displayName,
          intro: effectiveDraftIntro.trim(),
          theme,
        }),
      });
      await refresh();
    } finally {
      setBusyAction(false);
    }
  };

  const shiftQuickTheme = async (preset: ThemePreset) => {
    updateTheme({ preset });
    if (user) {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: { ...theme, preset } }),
      });
    }
  };

  if (loading) {
    return (
      <EditorialShell>
        <div className="max-w-[740px] mx-auto px-5 sm:px-8 py-24 text-sm text-[var(--tc-muted)] tc-lower">
          loading...
        </div>
      </EditorialShell>
    );
  }

  // Unauthenticated — pure centered Medium-style arrival (zero marketing grids)
  if (!user) {
    return (
      <EditorialShell>
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-12 tc-lower">
          <div className="space-y-5">
            <h1 className="font-serif text-4xl sm:text-5xl leading-[1.1] tracking-tight">
              a little piece of today, for someone in tomorrow.
            </h1>
            <p className="text-base text-[var(--tc-muted)] leading-relaxed max-w-lg">
              a quiet personal space to write stories, drop voicemails, save
              photographs, and seal them to open on a future day.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/auth"
                className="px-6 py-2.5 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 transition-opacity"
              >
                start writing
              </Link>
              <button
                type="button"
                disabled={busyAction}
                onClick={async () => {
                  setBusyAction(true);
                  await enterDemo();
                  setBusyAction(false);
                  router.refresh();
                }}
                className="px-5 py-2.5 text-sm rounded-full hairline text-[var(--tc-ink)] hover:border-[var(--tc-ink)] transition-colors cursor-pointer"
              >
                {busyAction ? "entering..." : "explore a sample"}
              </button>
            </div>
          </div>

          <figure className="space-y-2.5">
            <div className="aspect-[16/10] overflow-hidden rounded-lg bg-[var(--tc-elevated)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/demo/coastal-dusk.jpg"
                alt="dusk light through a timber coastal window"
                className="w-full h-full object-cover editorial-photo"
              />
            </div>
            <figcaption className="text-xs text-[var(--tc-muted)] flex items-center justify-between">
              <span>write alone or seal separate envelopes together</span>
              <PipMascot state="idle" showWhisper={false} />
            </figcaption>
          </figure>
        </div>
      </EditorialShell>
    );
  }

  // Authenticated Empty World — calm inline setup
  if (!fetching && capsules.length === 0) {
    return (
      <EditorialShell>
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-12 tc-lower">
          <div data-tour="home-greeting" className="flex items-center justify-between">
            <div className="space-y-1">
              <h1 className="font-serif text-4xl tracking-tight">
                hi, {user.displayName}.
              </h1>
              <p className="text-sm text-[var(--tc-muted)]">
                this space is yours. shape it how you like, then write your
                first capsule.
              </p>
            </div>
            <PipMascot state="waking" showWhisper={false} />
          </div>

          <form data-tour="empty-setup" onSubmit={handleSaveOnboardingIdentity} className="space-y-5">
            <label className="block space-y-1">
              <span className="text-xs text-[var(--tc-muted)]">your name</span>
              <input
                type="text"
                value={effectiveDraftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full bg-transparent py-2 hairline-b text-base focus:outline-none focus:border-[var(--tc-ink)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[var(--tc-muted)]">
                short line for your home page
              </span>
              <input
                type="text"
                value={effectiveDraftIntro}
                onChange={(e) => setDraftIntro(e.target.value)}
                placeholder="saving photos, voicemails, and quiet notes"
                className="w-full bg-transparent py-2 hairline-b text-sm focus:outline-none focus:border-[var(--tc-ink)]"
              />
            </label>

            <div className="flex flex-wrap gap-2 pt-1">
              {(
                [
                  ["midnight", "midnight"],
                  ["warm-paper", "warm paper"],
                  ["soft-pastel", "soft pastel"],
                  ["monochrome", "monochrome"],
                ] as [ThemePreset, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => void shiftQuickTheme(id)}
                  className={`px-3.5 py-1 text-xs rounded-full hairline cursor-pointer transition-colors ${
                    theme.preset === id
                      ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] border-transparent"
                      : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/compose"
                data-tour="first-capsule-cta"
                className="px-6 py-2.5 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
              >
                write your first capsule
              </Link>
              <button
                type="submit"
                disabled={busyAction}
                className="text-sm text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
              >
                save details
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={handleSeedDemo}
                className="text-sm text-[var(--tc-muted)] hover:text-[var(--tc-ink)] underline underline-offset-4 cursor-pointer"
              >
                {busyAction ? "loading..." : "load sample memories"}
              </button>
            </div>
          </form>
        </div>
      </EditorialShell>
    );
  }

  // Populated Home — Medium-style single-column reading & quick-capture flow (ZERO dashboard!)
  const readyToOpen = capsules
    .filter((v) => v.capsule.status === "sealed" && v.isUnlockable)
    .sort((a, b) => Date.parse(a.capsule.unlockAt) - Date.parse(b.capsule.unlockAt));

  const upcomingSealed = capsules
    .filter((v) => v.capsule.status === "sealed" && !v.isUnlockable)
    .sort((a, b) => Date.parse(a.capsule.unlockAt) - Date.parse(b.capsule.unlockAt));

  const featured = readyToOpen[0] ?? upcomingSealed[0] ?? null;
  const streamCapsules = capsules.filter(
    (v) => v.capsule.id !== featured?.capsule.id
  );

  const todayKey = toLocalDateKey(new Date());
  const calendarStrip = [
    { date: todayKey, label: "today", kind: "today" as const, href: `/calendar?date=${todayKey}` },
    ...capsules
      .filter((v) => v.capsule.status === "sealed")
      .map((v) => ({
        date: toLocalDateKey(v.capsule.unlockAt),
        label: v.capsule.title,
        kind: v.isUnlockable ? ("ready" as const) : ("unlock" as const),
        href: `/capsules/${v.capsule.id}`,
      })),
    ...milestones.map((m) => ({
      date: m.date,
      label: m.title,
      kind: "milestone" as const,
      href: `/calendar?date=${m.date}`,
    })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6);

  return (
    <EditorialShell>
      <div className="max-w-[740px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-12 tc-lower">
        {/* Quiet greeting */}
        <section data-tour="home-greeting" className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-serif text-3xl sm:text-4xl tracking-tight">
              {user.isDemoAccount
                ? "sample preview."
                : `${getTimeGreeting()}, ${user.displayName}.`}
            </h1>
            <p className="text-xs text-[var(--tc-muted)]">
              {user.isDemoAccount
                ? "a glimpse of how daily journals, voicemails, and sealed capsules live together."
                : `${formatLongDate(new Date())}${
                    user.intro ? ` — ${user.intro}` : ""
                  }`}
            </p>
          </div>
          <PipMascot
            state={readyToOpen.length > 0 ? "waking" : "greeting"}
            showWhisper={false}
          />
        </section>

        {/* Quick inline today capture (story or 1-click voicemail right here) */}
        <section data-tour="quick-capture" className="py-5 hairline-t hairline-b space-y-3">
          <form onSubmit={handleSaveTodayNote} className="space-y-3">
            <input
              type="text"
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder="jot down something from today, or drop a quick voicemail..."
              className="w-full bg-transparent text-base font-serif placeholder:text-[var(--tc-muted)]/60 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/compose"
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full hairline text-[var(--tc-ink)] hover:border-[var(--tc-ink)] transition-colors"
                >
                  <Feather className="w-3 h-3" />
                  <span>write a story</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setShowVoicemail((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full hairline text-[var(--tc-ink)] hover:border-[var(--tc-ink)] transition-colors cursor-pointer"
                >
                  <Mic className="w-3 h-3" />
                  <span>voicemail</span>
                </button>

                <Link
                  href="/calendar"
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)] transition-colors"
                >
                  <Calendar className="w-3 h-3" />
                  <span>calendar</span>
                </Link>
              </div>

              {quickNote.trim() && (
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-4 py-1 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] cursor-pointer"
                >
                  save to today
                </button>
              )}
            </div>
          </form>

          {showVoicemail && (
            <VoicemailRecorder
              busy={busyAction}
              onRecorded={handleSaveQuickVoicemail}
              onClose={() => setShowVoicemail(false)}
            />
          )}

          {quickSaved && (
            <p className="text-xs text-[var(--tc-accent)]">{quickSaved}</p>
          )}
        </section>

        {/* Featured ready-to-open or next reveal */}
        {featured && (
          <section data-tour="featured-capsule" className="space-y-4">
            <p className="text-xs text-[var(--tc-muted)]">
              {featured.capsule.status === "sealed" && featured.isUnlockable
                ? "ready to open"
                : `next up · ${formatRelativeUnlock(featured.capsule.unlockAt)}`}
            </p>
            <Link
              href={`/capsules/${featured.capsule.id}`}
              className="group grid grid-cols-1 sm:grid-cols-12 gap-6 items-center"
            >
              {featured.coverUrl && (
                <div className="sm:col-span-5 aspect-[4/3] overflow-hidden rounded-lg bg-[var(--tc-elevated)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={featured.coverUrl}
                    alt={featured.capsule.title}
                    className="w-full h-full object-cover editorial-photo group-hover:scale-[1.02]"
                  />
                </div>
              )}
              <div
                className={
                  featured.coverUrl ? "sm:col-span-7 space-y-2.5" : "sm:col-span-12 space-y-2.5"
                }
              >
                <h2 className="font-serif text-3xl tracking-tight group-hover:opacity-80 transition-opacity">
                  {featured.capsule.title}
                </h2>
                {featured.capsule.openingMessage && (
                  <p className="text-sm text-[var(--tc-muted)] leading-relaxed">
                    {featured.capsule.openingMessage}
                  </p>
                )}
                <div className="pt-1 flex items-center gap-3">
                  <span className="px-4 py-1.5 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]">
                    {featured.capsule.status === "sealed" &&
                    featured.isUnlockable
                      ? "open capsule"
                      : "view envelope"}
                  </span>
                  <span className="text-xs text-[var(--tc-muted)]">
                    {formatShortDate(featured.capsule.unlockAt)}
                  </span>
                </div>
              </div>
            </Link>
          </section>
        )}

        {/* Quiet calendar strip */}
        <section data-tour="calendar-strip" className="pt-4 hairline-t space-y-3">
          <div className="flex items-center justify-between text-xs text-[var(--tc-muted)]">
            <span>across your calendar</span>
            <Link href="/calendar" className="hover:text-[var(--tc-ink)]">
              open calendar →
            </Link>
          </div>
          <div className="flex gap-5 overflow-x-auto no-scrollbar pb-1">
            {calendarStrip.map((item, i) => (
              <Link
                key={`${item.date}-${i}`}
                href={item.href}
                className="shrink-0 group space-y-0.5 pr-4 hairline-r last:border-r-0"
              >
                <div className="flex items-center gap-1.5 text-xs text-[var(--tc-muted)]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      item.kind === "ready"
                        ? "bg-[var(--tc-ink)]"
                        : item.kind === "today"
                        ? "bg-[var(--tc-accent)]"
                        : "bg-[var(--tc-muted)]"
                    }`}
                  />
                  <span>{formatShortDate(item.date)}</span>
                </div>
                <p className="text-sm text-[var(--tc-ink)] group-hover:underline max-w-[160px] truncate">
                  {item.label}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Rediscovered past memory */}
        {resurfaced && (
          <section className="pt-6 hairline-t space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--tc-muted)]">
              <span>
                from {formatShortDate(resurfaced.date)} · {resurfaced.capsuleTitle}
              </span>
              <button
                type="button"
                onClick={resurfaceAnother}
                className="hover:text-[var(--tc-ink)] cursor-pointer"
              >
                another
              </button>
            </div>
            <div className="space-y-3">
              {resurfaced.kind === "photo" && resurfaced.mediaUrl && (
                <div className="aspect-[16/9] max-h-64 overflow-hidden rounded-lg bg-[var(--tc-elevated)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resurfaced.mediaUrl}
                    alt={resurfaced.caption || resurfaced.capsuleTitle}
                    className="w-full h-full object-cover editorial-photo"
                  />
                </div>
              )}
              <p className="font-serif text-xl leading-relaxed text-[var(--tc-ink)]">
                “{resurfaced.excerpt}”
              </p>
              {resurfaced.kind === "audio" && resurfaced.mediaUrl && (
                <EditorialAudioPlayer
                  src={resurfaced.mediaUrl}
                  label={resurfaced.caption || "voicemail"}
                />
              )}
              {resurfaced.music?.title && (
                <SongCard
                  compact
                  title={resurfaced.music.title}
                  artist={resurfaced.music.artist}
                  url={resurfaced.music.url}
                  artworkUrl={resurfaced.music.artworkUrl}
                  previewUrl={resurfaced.music.previewUrl}
                  provider={resurfaced.music.provider}
                />
              )}
            </div>
          </section>
        )}

        {/* Medium-style vertical stream of capsules */}
        {streamCapsules.length > 0 && (
          <section className="pt-6 hairline-t space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--tc-muted)] pb-2">
              <span>recent entries</span>
              <Link href="/capsules" className="hover:text-[var(--tc-ink)]">
                all ({capsules.length}) →
              </Link>
            </div>
            <div className="divide-y divide-[var(--tc-hairline)]">
              {streamCapsules.slice(0, 6).map((v) => (
                <Link
                  key={v.capsule.id}
                  href={
                    v.capsule.status === "draft"
                      ? `/compose/${v.capsule.id}`
                      : `/capsules/${v.capsule.id}`
                  }
                  className="py-5 flex items-center justify-between gap-6 group"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <h3 className="font-serif text-2xl group-hover:opacity-75 transition-opacity truncate">
                      {v.capsule.title}
                    </h3>
                    {v.capsule.openingMessage && (
                      <p className="text-sm text-[var(--tc-muted)] line-clamp-2">
                        {v.capsule.openingMessage}
                      </p>
                    )}
                    <p className="text-xs text-[var(--tc-slate)] pt-1">
                      {v.capsule.category} ·{" "}
                      {v.capsule.entryKind === "journal"
                        ? `journal · ${formatShortDate(v.capsule.createdAt)}`
                        : v.capsule.status === "draft"
                        ? "draft"
                        : v.capsule.status === "opened"
                        ? `opened ${formatShortDate(v.capsule.openedAt ?? v.capsule.unlockAt)}`
                        : v.isUnlockable
                        ? "ready to open"
                        : `opens ${formatShortDate(v.capsule.unlockAt)}`}
                    </p>
                  </div>
                  {v.coverUrl && (
                    <div className="w-24 h-16 shrink-0 overflow-hidden rounded bg-[var(--tc-elevated)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={v.coverUrl}
                        alt={v.capsule.title}
                        className="w-full h-full object-cover editorial-photo"
                      />
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </EditorialShell>
  );
}
