"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Feather,
  Mic,
  Music2,
  Plus,
  Trash2,
} from "lucide-react";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { PipMascot } from "@/components/mascot/pip-mascot";
import { useAuth } from "@/components/providers/auth-provider";
import { EditorialAudioPlayer } from "@/components/ui/editorial-audio-player";
import { VoicemailRecorder } from "@/components/ui/voicemail-recorder";
import type {
  CalendarNote,
  Capsule,
  CapsuleView,
  Milestone,
  MilestoneType,
} from "@/lib/types";
import {
  cn,
  formatLongDate,
  formatRelativeUnlock,
  toLocalDateKey,
} from "@/lib/utils";

interface CalendarUnlockItem {
  date: string;
  capsule: Capsule;
  coverUrl: string | null;
  isLocked: boolean;
  isUnlockable: boolean;
  ownerName: string;
}

interface CalendarCreationItem {
  date: string;
  capsule: Capsule;
  coverUrl: string | null;
}

interface ExpandedMilestone extends Milestone {
  displayDate: string;
  originalYear: number;
}

interface CalendarPayload {
  year: number;
  month: number | null;
  unlocks: CalendarUnlockItem[];
  creations: CalendarCreationItem[];
  milestones: ExpandedMilestone[];
  notes: CalendarNote[];
  onThisDayNotes: CalendarNote[];
  onThisDayCapsules: CapsuleView[];
}

type LayerFilter = "all" | "unlocks" | "milestones" | "memories" | "shared" | "notes";

function AlmanacContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();

  const initialDateParam = searchParams.get("date");
  const todayKey = toLocalDateKey(new Date());

  const [selectedDateKey, setSelectedDateKey] = useState<string>(
    initialDateParam && /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam)
      ? initialDateParam
      : todayKey
  );
  const [cursorMonth, setCursorMonth] = useState<Date>(() => {
    if (initialDateParam && /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam)) {
      return new Date(`${initialDateParam}T12:00:00`);
    }
    return new Date();
  });

  const [viewMode, setViewMode] = useState<"month" | "year">("month");
  const [layer, setLayer] = useState<LayerFilter>("all");
  const [data, setData] = useState<CalendarPayload | null>(null);
  const [nextUnlockDate, setNextUnlockDate] = useState<string | null>(null);

  // Day Stream inline forms
  const [activeDrawerForm, setActiveDrawerForm] = useState<
    "none" | "note" | "voicemail" | "milestone"
  >("none");
  const [noteBody, setNoteBody] = useState("");
  const [noteMood, setNoteMood] = useState("");
  const [noteSong, setNoteSong] = useState("");
  const [noteArtist, setNoteArtist] = useState("");
  const [noteAudioMediaId, setNoteAudioMediaId] = useState<string | null>(null);
  const [noteAudioUrl, setNoteAudioUrl] = useState<string | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);

  const [msTitle, setMsTitle] = useState("");
  const [msType, setMsType] = useState<Exclude<MilestoneType, "none">>("anniversary");
  const [msRecurring, setMsRecurring] = useState(true);
  const [msNote, setMsNote] = useState("");
  const [saving, setSaving] = useState(false);

  const cursorYear = cursorMonth.getFullYear();
  const cursorMonthNum = cursorMonth.getMonth() + 1;

  const fetchCalendar = useCallback(async () => {
    if (!user) return;
    const qs =
      viewMode === "year"
        ? `year=${cursorYear}`
        : `year=${cursorYear}&month=${cursorMonthNum}`;
    const res = await fetch(`/api/calendar?${qs}`, { cache: "no-store" });
    if (res.ok) {
      const payload = (await res.json()) as CalendarPayload;
      setData(payload);
    }
  }, [user, viewMode, cursorYear, cursorMonthNum]);

  useEffect(() => {
    const id = setTimeout(() => {
      void fetchCalendar();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchCalendar]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/capsules?status=sealed", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { capsules: [] }))
      .then((d: { capsules?: CapsuleView[] }) => {
        const sorted = (d.capsules ?? []).sort(
          (a, b) =>
            Date.parse(a.capsule.unlockAt) - Date.parse(b.capsule.unlockAt)
        );
        if (sorted[0]) {
          setNextUnlockDate(toLocalDateKey(sorted[0].capsule.unlockAt));
        }
      })
      .catch(() => {});
  }, [user]);

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(cursorMonth), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [cursorMonth]);

  const jumpToDate = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setCursorMonth(new Date(`${dateKey}T12:00:00`));
    setViewMode("month");
  };

  const handleDayVoicemail = async (file: File | Blob, filename?: string) => {
    setUploadingAudio(true);
    try {
      const fd = new FormData();
      if (file instanceof File) {
        fd.append("file", file);
      } else {
        fd.append("file", file, filename || `day-voicemail-${Date.now()}.webm`);
      }
      fd.append("kind", "audio");
      const upRes = await fetch("/api/media", { method: "POST", body: fd });
      if (upRes.ok) {
        const d = (await upRes.json()) as {
          media: { id: string; url?: string };
        };
        setNoteAudioMediaId(d.media.id);
        setNoteAudioUrl(d.media.url ?? null);
        setActiveDrawerForm("note");
      }
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim() && !noteAudioMediaId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/calendar-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDateKey,
          body: noteBody.trim() || "voicemail note",
          mood: noteMood,
          songTitle: noteSong,
          songArtist: noteArtist,
          audioMediaId: noteAudioMediaId,
        }),
      });
      if (res.ok) {
        setNoteBody("");
        setNoteMood("");
        setNoteSong("");
        setNoteArtist("");
        setNoteAudioMediaId(null);
        setNoteAudioUrl(null);
        setActiveDrawerForm("none");
        await fetchCalendar();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    await fetch(`/api/calendar-notes/${id}`, { method: "DELETE" });
    await fetchCalendar();
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/milestones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: msTitle,
          date: selectedDateKey,
          type: msType,
          recurringYearly: msRecurring,
          note: msNote,
        }),
      });
      if (res.ok) {
        setMsTitle("");
        setMsNote("");
        setActiveDrawerForm("none");
        await fetchCalendar();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMilestone = async (id: string) => {
    await fetch(`/api/milestones/${id}`, { method: "DELETE" });
    await fetchCalendar();
  };

  if (loading) {
    return (
      <div className="max-w-[860px] mx-auto px-5 sm:px-8 py-20 text-sm text-[var(--tc-muted)] tc-lower">
        loading calendar...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 space-y-4 tc-lower">
        <h1 className="font-serif text-3xl">calendar</h1>
        <p className="text-sm text-[var(--tc-muted)]">
          sign in to view your upcoming reveals, milestones, and daily notes.
        </p>
        <Link
          href="/auth?next=/calendar"
          className="inline-block px-5 py-2 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
        >
          enter
        </Link>
      </div>
    );
  }

  const visibleUnlocks = (data?.unlocks ?? []).filter((u) => {
    if (layer === "all" || layer === "unlocks") return true;
    if (layer === "shared") return u.capsule.isCollaborative;
    return false;
  });

  const visibleCreations = (data?.creations ?? []).filter((c) => {
    if (layer === "all" || layer === "memories") return true;
    if (layer === "shared") return c.capsule.isCollaborative;
    return false;
  });

  const visibleMilestones = (data?.milestones ?? []).filter(
    () => layer === "all" || layer === "milestones"
  );

  const visibleNotes = (data?.notes ?? []).filter(
    () => layer === "all" || layer === "notes"
  );

  const dayUnlocks = (data?.unlocks ?? []).filter(
    (u) => u.date === selectedDateKey
  );
  const dayCreations = (data?.creations ?? []).filter(
    (c) => c.date === selectedDateKey
  );
  const dayMilestones = (data?.milestones ?? []).filter(
    (m) => m.displayDate === selectedDateKey
  );
  const dayNotes = (data?.notes ?? []).filter(
    (n) => n.date === selectedDateKey
  );

  const selectedMmDd = selectedDateKey.slice(5);
  const selectedYearNum = Number(selectedDateKey.slice(0, 4));
  const onThisDayNotes = (data?.onThisDayNotes ?? []).filter(
    (n) =>
      n.date.slice(5) === selectedMmDd &&
      Number(n.date.slice(0, 4)) !== selectedYearNum
  );
  const onThisDayCapsules = (data?.onThisDayCapsules ?? []).filter(
    (v) =>
      toLocalDateKey(v.capsule.createdAt).slice(5) === selectedMmDd &&
      Number(toLocalDateKey(v.capsule.createdAt).slice(0, 4)) !== selectedYearNum
  );

  const selectedDateObj = new Date(`${selectedDateKey}T12:00:00`);

  return (
    <div className="max-w-[860px] mx-auto px-5 sm:px-8 py-10 sm:py-12 space-y-10 tc-lower">
      {/* Calm typographic header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 hairline-b">
        <div className="flex items-baseline gap-4 flex-wrap">
          <h1 className="font-serif text-4xl tracking-tight">
            {viewMode === "month"
              ? format(cursorMonth, "MMMM yyyy").toLowerCase()
              : `${cursorYear}`}
          </h1>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label={viewMode === "month" ? "previous month" : "previous year"}
              onClick={() =>
                setCursorMonth((d) =>
                  viewMode === "month" ? subMonths(d, 1) : subMonths(d, 12)
                )
              }
              className="p-1 text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label={viewMode === "month" ? "next month" : "next year"}
              onClick={() =>
                setCursorMonth((d) =>
                  viewMode === "month" ? addMonths(d, 1) : addMonths(d, 12)
                )
              }
              className="p-1 text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => jumpToDate(todayKey)}
            className="px-3 py-1 rounded-full hairline text-[var(--tc-ink)] hover:border-[var(--tc-ink)] cursor-pointer"
          >
            today
          </button>
          {nextUnlockDate && (
            <button
              type="button"
              onClick={() => jumpToDate(nextUnlockDate)}
              className="px-3 py-1 rounded-full hairline text-[var(--tc-ink)] hover:border-[var(--tc-ink)] cursor-pointer"
            >
              next unlock
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const d = new Date();
              d.setFullYear(d.getFullYear() + 1);
              jumpToDate(toLocalDateKey(d));
            }}
            className="px-3 py-1 rounded-full hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
          >
            +1y
          </button>
          <button
            type="button"
            onClick={() => {
              const d = new Date();
              d.setFullYear(d.getFullYear() + 5);
              jumpToDate(toLocalDateKey(d));
            }}
            className="px-3 py-1 rounded-full hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
          >
            +5y
          </button>

          <div className="inline-flex rounded-full hairline p-0.5 ml-1">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={cn(
                "px-3 py-0.5 rounded-full cursor-pointer transition-colors",
                viewMode === "month"
                  ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
                  : "text-[var(--tc-muted)]"
              )}
            >
              month
            </button>
            <button
              type="button"
              onClick={() => setViewMode("year")}
              className={cn(
                "px-3 py-0.5 rounded-full cursor-pointer transition-colors",
                viewMode === "year"
                  ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
                  : "text-[var(--tc-muted)]"
              )}
            >
              year
            </button>
          </div>
        </div>
      </div>

      {/* Layer links */}
      <div className="flex flex-wrap items-center gap-4 text-xs">
        {(
          [
            ["all", "all"],
            ["unlocks", "unlocks"],
            ["milestones", "milestones"],
            ["memories", "written"],
            ["shared", "shared"],
            ["notes", "notes & voicemails"],
          ] as [LayerFilter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setLayer(id)}
            className={cn(
              "pb-0.5 cursor-pointer transition-colors",
              layer === id
                ? "text-[var(--tc-ink)] border-b border-[var(--tc-ink)]"
                : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Calendar Spread */}
      {viewMode === "month" ? (
        <div className="space-y-2">
          <div className="grid grid-cols-7 pb-2 text-xs text-[var(--tc-muted)]">
            {["sun", "mon", "tue", "wed", "thu", "fri", "sat"].map((d) => (
              <div key={d} className="text-center">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {monthDays.map((dayObj) => {
              const key = toLocalDateKey(dayObj);
              const inMonth = isSameMonth(dayObj, cursorMonth);
              const isToday = key === todayKey;
              const isSelected = key === selectedDateKey;

              const dayU = visibleUnlocks.filter((u) => u.date === key);
              const dayC = visibleCreations.filter((c) => c.date === key);
              const dayM = visibleMilestones.filter((m) => m.displayDate === key);
              const dayN = visibleNotes.filter((n) => n.date === key);

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSelectedDateKey(key);
                    setActiveDrawerForm("none");
                  }}
                  className={cn(
                    "min-h-[64px] sm:min-h-[78px] p-2 rounded-lg text-left flex flex-col justify-between transition-colors cursor-pointer",
                    !inMonth && "opacity-30",
                    isSelected
                      ? "bg-[var(--tc-surface)] ring-1 ring-[var(--tc-ink)]/40"
                      : "hover:bg-[var(--tc-elevated)]"
                  )}
                >
                  <span
                    className={cn(
                      "text-xs tabular-nums w-6 h-6 flex items-center justify-center rounded-full",
                      isToday
                        ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] font-medium"
                        : "text-[var(--tc-ink)]"
                    )}
                  >
                    {format(dayObj, "d")}
                  </span>

                  <div className="space-y-1">
                    {dayU[0] && (
                      <p className="hidden sm:block text-[11px] truncate text-[var(--tc-ink)]">
                        {dayU[0].capsule.title}
                      </p>
                    )}
                    {!dayU[0] && dayM[0] && (
                      <p className="hidden sm:block text-[11px] truncate text-[var(--tc-muted)]">
                        {dayM[0].title}
                      </p>
                    )}
                    <div className="flex items-center gap-1">
                      {dayU.map((u) => (
                        <span
                          key={u.capsule.id}
                          className="w-1.5 h-1.5 rounded-full bg-[var(--tc-ink)]"
                        />
                      ))}
                      {dayM.map((m) => (
                        <span
                          key={m.id}
                          className="w-1.5 h-1.5 rounded-full bg-[var(--tc-accent)]"
                        />
                      ))}
                      {(dayC.length > 0 || dayN.length > 0) && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--tc-slate)]" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
          {Array.from({ length: 12 }, (_, mIdx) => {
            const mDate = new Date(cursorYear, mIdx, 1);
            const mDays = eachDayOfInterval({
              start: startOfMonth(mDate),
              end: endOfMonth(mDate),
            });
            const startPad = startOfMonth(mDate).getDay();
            return (
              <button
                key={mIdx}
                type="button"
                onClick={() => {
                  setCursorMonth(mDate);
                  setViewMode("month");
                }}
                className="p-3 rounded-lg text-left hover:bg-[var(--tc-elevated)] transition-colors cursor-pointer space-y-2.5"
              >
                <span className="font-serif text-lg block">
                  {format(mDate, "MMMM").toLowerCase()}
                </span>
                <div className="grid grid-cols-7 gap-1 text-[10px] text-[var(--tc-muted)]">
                  {Array.from({ length: startPad }).map((_, idx) => (
                    <span key={`pad-${idx}`} />
                  ))}
                  {mDays.map((dObj) => {
                    const k = toLocalDateKey(dObj);
                    const hasU = visibleUnlocks.some((u) => u.date === k);
                    const hasM = visibleMilestones.some(
                      (m) => m.displayDate === k
                    );
                    const hasN =
                      visibleNotes.some((n) => n.date === k) ||
                      visibleCreations.some((c) => c.date === k);
                    return (
                      <span
                        key={k}
                        className={cn(
                          "w-4 h-4 flex items-center justify-center rounded-full tabular-nums",
                          hasU
                            ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
                            : hasM
                            ? "bg-[var(--tc-accent)] text-[var(--tc-seal-ink)]"
                            : hasN
                            ? "border border-[var(--tc-muted)] text-[var(--tc-ink)]"
                            : k === todayKey
                            ? "border border-[var(--tc-ink)]"
                            : ""
                        )}
                      >
                        {format(dObj, "d")}
                      </span>
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Day Stream — Medium-style clean actions & entries */}
      <section className="pt-8 hairline-t space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[var(--tc-muted)]">
              {selectedDateKey === todayKey
                ? "today"
                : formatRelativeUnlock(`${selectedDateKey}T12:00:00`)}
            </p>
            <h2 className="font-serif text-3xl tracking-tight">
              {formatLongDate(selectedDateObj)}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push(`/compose?date=${encodeURIComponent(selectedDateKey)}`)
              }
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] cursor-pointer"
            >
              <Feather className="w-3.5 h-3.5" />
              <span>write for this day</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDrawerForm((f) =>
                  f === "voicemail" ? "none" : "voicemail"
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>voicemail</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDrawerForm((f) => (f === "note" ? "none" : "note"))
              }
              className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>note</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDrawerForm((f) =>
                  f === "milestone" ? "none" : "milestone"
                )
              }
              className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>milestone</span>
            </button>
          </div>
        </div>

        {activeDrawerForm === "voicemail" && (
          <VoicemailRecorder
            busy={uploadingAudio}
            onRecorded={handleDayVoicemail}
            onClose={() => setActiveDrawerForm("none")}
          />
        )}

        {/* Inline Note + Voicemail Form */}
        {activeDrawerForm === "note" && (
          <form
            onSubmit={handleSaveNote}
            className="p-4 rounded-xl bg-[var(--tc-elevated)] hairline space-y-3"
          >
            {noteAudioUrl && (
              <EditorialAudioPlayer src={noteAudioUrl} label="recorded voicemail" />
            )}
            <textarea
              rows={3}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="write a note from this day..."
              className="w-full bg-transparent text-sm py-1 hairline-b focus:outline-none resize-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={noteMood}
                onChange={(e) => setNoteMood(e.target.value)}
                placeholder="mood (optional)"
                className="bg-transparent text-xs py-1 hairline-b focus:outline-none"
              />
              <input
                type="text"
                value={noteSong}
                onChange={(e) => setNoteSong(e.target.value)}
                placeholder="song (optional)"
                className="bg-transparent text-xs py-1 hairline-b focus:outline-none"
              />
              <input
                type="text"
                value={noteArtist}
                onChange={(e) => setNoteArtist(e.target.value)}
                placeholder="artist (optional)"
                className="bg-transparent text-xs py-1 hairline-b focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveDrawerForm("none")}
                className="text-xs text-[var(--tc-muted)] cursor-pointer"
              >
                cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] cursor-pointer"
              >
                {saving ? "saving..." : "save"}
              </button>
            </div>
          </form>
        )}

        {/* Inline Milestone Form */}
        {activeDrawerForm === "milestone" && (
          <form
            onSubmit={handleSaveMilestone}
            className="p-4 rounded-xl bg-[var(--tc-elevated)] hairline space-y-3"
          >
            <input
              type="text"
              required
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="milestone title (e.g. our anniversary, mom's birthday)"
              className="w-full bg-transparent text-sm py-1.5 hairline-b focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={msType}
                onChange={(e) =>
                  setMsType(e.target.value as Exclude<MilestoneType, "none">)
                }
                className="bg-[var(--tc-surface)] text-xs px-2.5 py-1 rounded-lg hairline focus:outline-none"
              >
                <option value="anniversary">anniversary</option>
                <option value="birthday">birthday</option>
                <option value="graduation">graduation</option>
                <option value="new_year">new year</option>
                <option value="custom">custom</option>
              </select>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--tc-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={msRecurring}
                  onChange={(e) => setMsRecurring(e.target.checked)}
                />
                <span>every year</span>
              </label>
            </div>
            <input
              type="text"
              value={msNote}
              onChange={(e) => setMsNote(e.target.value)}
              placeholder="short note (optional)"
              className="w-full bg-transparent text-xs py-1 hairline-b focus:outline-none"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveDrawerForm("none")}
                className="text-xs text-[var(--tc-muted)] cursor-pointer"
              >
                cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] cursor-pointer"
              >
                {saving ? "saving..." : "save"}
              </button>
            </div>
          </form>
        )}

        {/* Entries on selected date */}
        <div className="space-y-6">
          {dayUnlocks.map((u) => (
            <div
              key={u.capsule.id}
              className="py-4 hairline-b flex items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-xs text-[var(--tc-muted)]">
                  {u.capsule.status === "opened"
                    ? "opened capsule"
                    : u.isUnlockable
                    ? "ready to open"
                    : "opens on this day"}
                </p>
                <p className="font-serif text-2xl">{u.capsule.title}</p>
                {u.capsule.openingMessage && (
                  <p className="text-sm text-[var(--tc-muted)]">
                    {u.capsule.openingMessage}
                  </p>
                )}
              </div>
              <Link
                href={`/capsules/${u.capsule.id}`}
                className="px-4 py-1.5 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] shrink-0"
              >
                {u.capsule.status === "sealed" && u.isUnlockable
                  ? "open"
                  : "view"}
              </Link>
            </div>
          ))}

          {dayMilestones.map((m) => (
            <div
              key={m.id}
              className="py-3 hairline-b flex items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <p className="text-xs text-[var(--tc-accent)]">
                  milestone · {m.type.replace("_", " ")}
                  {m.recurringYearly ? " · yearly" : ""}
                </p>
                <p className="font-serif text-xl">{m.title}</p>
                {m.note && (
                  <p className="text-sm text-[var(--tc-muted)]">{m.note}</p>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  href={`/compose?date=${selectedDateKey}&milestone=${m.type}&milestoneLabel=${encodeURIComponent(
                    m.title
                  )}`}
                  className="text-xs underline underline-offset-4"
                >
                  write
                </Link>
                <button
                  type="button"
                  aria-label={`delete ${m.title}`}
                  onClick={() => handleDeleteMilestone(m.id)}
                  className="text-[var(--tc-muted)] hover:text-[#d9776c] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {dayNotes.map((n) => (
            <div key={n.id} className="py-3 hairline-b space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <p className="font-serif text-lg leading-relaxed">{n.body}</p>
                <button
                  type="button"
                  aria-label="delete note"
                  onClick={() => handleDeleteNote(n.id)}
                  className="text-[var(--tc-muted)] hover:text-[#d9776c] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {n.audioUrl && (
                <EditorialAudioPlayer src={n.audioUrl} label="voicemail" />
              )}
              {(n.mood || n.songTitle) && (
                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--tc-muted)]">
                  {n.mood && <span>{n.mood}</span>}
                  {n.songTitle && (
                    <span className="inline-flex items-center gap-1">
                      <Music2 className="w-3 h-3" />
                      {n.songTitle}
                      {n.songArtist ? ` — ${n.songArtist}` : ""}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}

          {dayCreations.map((c) => (
            <Link
              key={c.capsule.id}
              href={
                c.capsule.status === "draft"
                  ? `/compose/${c.capsule.id}`
                  : `/capsules/${c.capsule.id}`
              }
              className="block py-2 text-sm text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
            >
              written this day: <span className="font-serif text-lg text-[var(--tc-ink)]">{c.capsule.title}</span>
            </Link>
          ))}

          {(onThisDayNotes.length > 0 || onThisDayCapsules.length > 0) && (
            <div className="pt-3 space-y-2">
              <p className="text-xs text-[var(--tc-muted)]">on this day in earlier years</p>
              {onThisDayNotes.map((n) => (
                <p key={n.id} className="font-serif italic text-lg">
                  {n.date.slice(0, 4)} — {n.body}
                </p>
              ))}
              {onThisDayCapsules.map((v) => (
                <Link
                  key={v.capsule.id}
                  href={`/capsules/${v.capsule.id}`}
                  className="block text-sm hover:underline"
                >
                  {v.capsule.createdAt.slice(0, 4)} — {v.capsule.title}
                </Link>
              ))}
            </div>
          )}

          {dayUnlocks.length === 0 &&
            dayMilestones.length === 0 &&
            dayNotes.length === 0 &&
            dayCreations.length === 0 &&
            onThisDayNotes.length === 0 &&
            onThisDayCapsules.length === 0 && (
              <div className="flex items-center gap-3 py-4 text-sm text-[var(--tc-muted)]">
                <PipMascot size="sm" showWhisper={false} />
                <span>nothing pinned here yet. drop a voicemail, note, or schedule a capsule.</span>
              </div>
            )}
        </div>
      </section>
    </div>
  );
}

export default function CalendarPage() {
  return (
    <EditorialShell>
      <Suspense
        fallback={
          <div className="max-w-[860px] mx-auto px-5 sm:px-8 py-20 text-sm text-[var(--tc-muted)] tc-lower">
            loading calendar...
          </div>
        }
      >
        <AlmanacContent />
      </Suspense>
    </EditorialShell>
  );
}
