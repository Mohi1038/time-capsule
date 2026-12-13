"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import * as Popover from "@radix-ui/react-popover";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  FileText,
  Film,
  Mic,
  Minus,
  Music2,
  Plus,
  X,
} from "lucide-react";
import { PipMascot } from "@/components/mascot/pip-mascot";
import { useMascot } from "@/components/mascot/mascot-context";
import { useAuth } from "@/components/providers/auth-provider";
import { EditorialAudioPlayer } from "@/components/ui/editorial-audio-player";
import { VoicemailRecorder } from "@/components/ui/voicemail-recorder";
import { SongCard } from "@/components/ui/song-card";
import { SongPicker } from "@/components/ui/song-picker";
import { getWritingFont, WRITING_FONTS } from "@/lib/writing-fonts";
import type {
  CapsuleMedia,
  CapsuleView,
  LetterFont,
  MilestoneType,
  StoryBlock,
  VisibilityMode,
} from "@/lib/types";
import { DEFAULT_CATEGORIES } from "@/lib/types";
import { cn, formatLongDate, toLocalDateKey } from "@/lib/utils";

interface CapsuleComposerProps {
  existingCapsuleId?: string;
}

function makeId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `blk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function CapsuleComposer({ existingCapsuleId }: CapsuleComposerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { setMascotState, setAudioLevel } = useMascot();

  const dateParam = searchParams.get("date");
  const milestoneParam = searchParams.get("milestone") as MilestoneType | null;
  const milestoneLabelParam = searchParams.get("milestoneLabel");
  const collabParam = searchParams.get("collaborative");

  const [loadingDraft, setLoadingDraft] = useState(Boolean(existingCapsuleId));
  const [title, setTitle] = useState("");
  const [openingMessage, setOpeningMessage] = useState("");
  const [letterFont, setLetterFont] = useState<LetterFont>(
    user?.theme.defaultLetterFont ?? "serif"
  );
  const [blocks, setBlocks] = useState<StoryBlock[]>([
    { id: "init-1", type: "paragraph", text: "" },
  ]);
  const [coverMediaId, setCoverMediaId] = useState<string | null>(null);

  // Seal sheet state (Medium Publish-style)
  const [fontMenuOpen, setFontMenuOpen] = useState(false);
  const [sealSheetOpen, setSealSheetOpen] = useState(false);
  const [category, setCategory] = useState(
    user?.customCategories?.[0] ?? DEFAULT_CATEGORIES[0]
  );
  const [milestoneType, setMilestoneType] = useState<MilestoneType>(
    milestoneParam ?? "none"
  );
  const [milestoneLabel, setMilestoneLabel] = useState(
    milestoneLabelParam ?? ""
  );
  const [unlockDateKey, setUnlockDateKey] = useState<string>(() => {
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return dateParam;
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return toLocalDateKey(d);
  });
  const [instantReveal, setInstantReveal] = useState(false);
  const [isCollaborative, setIsCollaborative] = useState(collabParam === "1");
  const [visibilityMode, setVisibilityMode] =
    useState<VisibilityMode>("private_envelopes");

  // Inline `+` menu state
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [insertAfterIndex, setInsertAfterIndex] = useState<number>(0);
  const [showVoicemailBar, setShowVoicemailBar] = useState(false);
  const [showSongPicker, setShowSongPicker] = useState(false);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sealingRitual, setSealingRitual] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load draft if editing
  useEffect(() => {
    if (!existingCapsuleId) return;
    let cancelled = false;
    fetch(`/api/capsules/${existingCapsuleId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { capsule?: CapsuleView } | null) => {
        if (cancelled) return;
        if (!d?.capsule) {
          setError("draft not found.");
          return;
        }
        const v = d.capsule;
        setTitle(v.capsule.title);
        setOpeningMessage(v.capsule.openingMessage);
        setCategory(v.capsule.category);
        setMilestoneType(v.capsule.milestoneType);
        setMilestoneLabel(v.capsule.milestoneLabel);
        setUnlockDateKey(toLocalDateKey(v.capsule.unlockAt));
        setIsCollaborative(v.capsule.isCollaborative);
        setVisibilityMode(v.capsule.visibilityMode);
        setLetterFont(v.capsule.letterFont);
        setCoverMediaId(v.capsule.coverMediaId);

        if (v.myContribution?.blocks && v.myContribution.blocks.length > 0) {
          setBlocks(v.myContribution.blocks);
        } else {
          const rebuilt: StoryBlock[] = [];
          if (v.myContribution?.letterBody) {
            rebuilt.push({
              id: makeId(),
              type: "paragraph",
              text: v.myContribution.letterBody,
            });
          }
          for (const m of v.myMedia) {
            if (m.kind === "photo") {
              rebuilt.push({
                id: makeId(),
                type: "photo",
                mediaId: m.id,
                url: m.url,
                caption: m.caption,
              });
            } else if (m.kind === "audio") {
              rebuilt.push({
                id: makeId(),
                type: "audio",
                mediaId: m.id,
                url: m.url,
                caption: m.caption,
              });
            } else if (m.kind === "video") {
              rebuilt.push({
                id: makeId(),
                type: "video",
                mediaId: m.id,
                url: m.url,
                caption: m.caption,
              });
            } else if (m.kind === "file") {
              rebuilt.push({
                id: makeId(),
                type: "file",
                mediaId: m.id,
                filename: m.filename,
                url: m.url,
              });
            }
          }
          if (v.myContribution?.music?.title) {
            rebuilt.push({
              id: makeId(),
              type: "song",
              title: v.myContribution.music.title,
              artist: v.myContribution.music.artist,
              url: v.myContribution.music.url,
              note: v.myContribution.music.note,
            });
          }
          if (rebuilt.length === 0) {
            rebuilt.push({ id: makeId(), type: "paragraph", text: "" });
          }
          setBlocks(rebuilt);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDraft(false);
      });
    return () => {
      cancelled = true;
    };
  }, [existingCapsuleId]);

  // Mascot state reactions
  useEffect(() => {
    const hasWords = blocks.some(
      (b) => b.type === "paragraph" && b.text.trim().length > 0
    );
    if (sealingRitual) {
      setMascotState("sealing", "sealing...");
    } else if (recording) {
      setMascotState("recording", "listening...");
    } else if (hasWords || title.trim().length > 0) {
      setMascotState("writing", null);
    } else {
      setMascotState("idle", null);
    }
  }, [sealingRitual, recording, blocks, title, setMascotState]);

  const insertBlockAt = (block: StoryBlock, afterIdx: number, addTrailingPara = true) => {
    setBlocks((prev) => {
      const next = [...prev];
      const pos = Math.min(Math.max(0, afterIdx + 1), next.length);
      next.splice(pos, 0, block);
      if (
        addTrailingPara &&
        block.type !== "paragraph" &&
        (pos === next.length - 1 || next[pos + 1]?.type !== "paragraph")
      ) {
        next.splice(pos + 1, 0, { id: makeId(), type: "paragraph", text: "" });
      }
      return next;
    });
    setPlusMenuOpen(false);
  };

  const updateBlock = (id: string, patch: Partial<StoryBlock>) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? ({ ...b, ...patch } as StoryBlock) : b))
    );
  };

  const removeBlock = async (block: StoryBlock) => {
    if (
      block.type === "photo" ||
      block.type === "audio" ||
      block.type === "video" ||
      block.type === "file"
    ) {
      await fetch(`/api/media/${block.mediaId}`, { method: "DELETE" }).catch(
        () => {}
      );
      if (coverMediaId === block.mediaId) setCoverMediaId(null);
    }
    setBlocks((prev) => {
      const filtered = prev.filter((b) => b.id !== block.id);
      return filtered.length > 0
        ? filtered
        : [{ id: makeId(), type: "paragraph", text: "" }];
    });
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    setBlocks((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const uploadMediaAndInsert = async (
    file: File | Blob,
    kind: CapsuleMedia["kind"],
    filename?: string
  ) => {
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      if (file instanceof File) {
        fd.append("file", file);
      } else {
        fd.append("file", file, filename || `voicemail-${Date.now()}.webm`);
      }
      fd.append("kind", kind);
      if (existingCapsuleId) fd.append("capsuleId", existingCapsuleId);

      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = (await res.json()) as {
        media?: CapsuleMedia;
        error?: string;
      };
      if (!res.ok || !data.media) {
        setError((data.error ?? "upload failed.").toLowerCase());
        return;
      }

      const m = data.media;
      if (kind === "photo") {
        if (!coverMediaId) setCoverMediaId(m.id);
        insertBlockAt(
          { id: makeId(), type: "photo", mediaId: m.id, url: m.url, caption: "" },
          insertAfterIndex
        );
      } else if (kind === "audio") {
        insertBlockAt(
          { id: makeId(), type: "audio", mediaId: m.id, url: m.url, caption: "" },
          insertAfterIndex
        );
        setShowVoicemailBar(false);
      } else if (kind === "video") {
        insertBlockAt(
          { id: makeId(), type: "video", mediaId: m.id, url: m.url, caption: "" },
          insertAfterIndex
        );
      } else {
        insertBlockAt(
          {
            id: makeId(),
            type: "file",
            mediaId: m.id,
            filename: m.filename,
            url: m.url,
          },
          insertAfterIndex
        );
      }
    } finally {
      setUploading(false);
    }
  };

  const applyPresetOffset = (days: number, instant = false) => {
    if (instant) {
      setInstantReveal(true);
      setUnlockDateKey(toLocalDateKey(new Date()));
      return;
    }
    setInstantReveal(false);
    const d = new Date();
    d.setDate(d.getDate() + days);
    setUnlockDateKey(toLocalDateKey(d));
  };

  const submitCapsule = async (action: "draft" | "journal" | "seal") => {
    setError(null);
    const cleanBlocks = blocks.filter(
      (b) => b.type !== "paragraph" || b.text.trim().length > 0
    );

    if (action !== "draft" && !title.trim() && cleanBlocks.length === 0) {
      setError(
        action === "seal"
          ? "add a title, a few lines, or a voicemail before sealing."
          : "add a title, a few lines, or a voicemail before saving."
      );
      return;
    }

    setSaving(true);
    if (action === "seal") {
      setSealSheetOpen(false);
      setSealingRitual(true);
    }

    const nowIso = new Date().toISOString();
    const unlockIso =
      action === "journal"
        ? nowIso
        : instantReveal
        ? new Date(Date.now() - 1000).toISOString()
        : new Date(`${unlockDateKey}T09:00:00`).toISOString();

    const mediaIds: string[] = [];
    const mediaCaptions: Record<string, string> = {};
    for (const b of cleanBlocks) {
      if (
        b.type === "photo" ||
        b.type === "audio" ||
        b.type === "video" ||
        b.type === "file"
      ) {
        mediaIds.push(b.mediaId);
        if ("caption" in b && b.caption) {
          mediaCaptions[b.mediaId] = b.caption;
        }
      }
    }

    const payload = {
      title: title.trim() || "untitled",
      openingMessage: openingMessage.trim(),
      category,
      milestoneType,
      milestoneLabel: milestoneLabel.trim(),
      unlockAt: unlockIso,
      entryKind: action === "journal" ? ("journal" as const) : ("capsule" as const),
      status:
        action === "journal"
          ? ("opened" as const)
          : action === "seal"
          ? ("sealed" as const)
          : ("draft" as const),
      action:
        action === "journal"
          ? ("save_journal" as const)
          : action === "seal"
          ? ("seal" as const)
          : ("save_draft" as const),
      isCollaborative,
      visibilityMode,
      blocks: cleanBlocks.length > 0 ? cleanBlocks : blocks,
      letterFont,
      mediaIds,
      coverMediaId,
      mediaCaptions,
    };

    try {
      const res = await fetch(
        existingCapsuleId ? `/api/capsules/${existingCapsuleId}` : "/api/capsules",
        {
          method: existingCapsuleId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as {
        capsule?: CapsuleView;
        error?: string;
      };
      if (!res.ok || !data.capsule) {
        setSealingRitual(false);
        setError((data.error ?? "could not save.").toLowerCase());
        return;
      }

      if (action === "seal") {
        await new Promise((r) => setTimeout(r, 750));
        router.push(`/capsules/${data.capsule.capsule.id}`);
      } else if (action === "journal") {
        router.push(`/capsules/${data.capsule.capsule.id}`);
      } else {
        setNotice("draft saved");
        setTimeout(() => setNotice(null), 2200);
        if (!existingCapsuleId) {
          router.replace(`/compose/${data.capsule.capsule.id}`);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  if (loadingDraft) {
    return (
      <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 text-sm text-[var(--tc-muted)] tc-lower">
        loading draft...
      </div>
    );
  }

  const categories =
    user?.customCategories && user.customCategories.length > 0
      ? user.customCategories
      : DEFAULT_CATEGORIES;

  return (
    <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-8 relative">
      {/* Hidden file inputs triggered directly by Medium-style `+` menu */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          files.forEach((f) => void uploadMediaAndInsert(f, "photo"));
          e.currentTarget.value = "";
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void uploadMediaAndInsert(f, "video");
          e.currentTarget.value = "";
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void uploadMediaAndInsert(f, "file");
          e.currentTarget.value = "";
        }}
      />

      {/* Quiet sealing overlay */}
      <AnimatePresence>
        {sealingRitual && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[var(--tc-backdrop)] backdrop-blur-sm flex flex-col items-center justify-center gap-4 px-6 text-center tc-lower"
          >
            <PipMascot size="lg" state="sealing" showWhisper={false} />
            <p className="font-serif text-2xl text-[var(--tc-ink)]">
              sealing “{title.trim() || "untitled"}”
            </p>
            <p className="text-xs text-[var(--tc-muted)]">
              opens {instantReveal ? "today" : formatLongDate(unlockDateKey)}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Medium-like top action strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 hairline-b tc-lower">
        <div className="flex items-center gap-3">
          <PipMascot size="sm" showWhisper={false} />
          <span className="text-xs text-[var(--tc-muted)]">
            {uploading
              ? "uploading..."
              : notice
              ? notice
              : existingCapsuleId
              ? "editing"
              : "today"}
          </span>
          <span className="text-[var(--tc-hairline-strong)]">·</span>
          <Popover.Root open={fontMenuOpen} onOpenChange={setFontMenuOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
              >
                <span>{getWritingFont(letterFont).label}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="start"
                sideOffset={8}
                className="z-50 w-52 p-1.5 rounded-xl bg-[var(--tc-elevated)] border border-[var(--tc-hairline-strong)] shadow-[var(--tc-shadow)] tc-lower"
              >
                {WRITING_FONTS.map((f) => {
                  const active = letterFont === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setLetterFont(f.id);
                        setFontMenuOpen(false);
                      }}
                      className={cn(
                        "w-full px-3 py-2 rounded-lg flex items-center justify-between text-left transition-colors cursor-pointer",
                        active
                          ? "bg-[var(--tc-surface)] text-[var(--tc-ink)]"
                          : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)] hover:bg-[var(--tc-surface)]/50"
                      )}
                    >
                      <span className={cn("text-base leading-none", f.className)}>
                        {f.label}
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-[var(--tc-accent)]" />}
                    </button>
                  );
                })}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => void submitCapsule("draft")}
            className="text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
          >
            draft
          </button>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => void submitCapsule("journal")}
            className="px-3.5 py-1.5 text-xs rounded-full hairline text-[var(--tc-ink)] hover:border-[var(--tc-ink)] disabled:opacity-50 cursor-pointer"
          >
            save entry
          </button>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => setSealSheetOpen(true)}
            className="px-4 py-1.5 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            seal for later
          </button>
        </div>
      </div>

      {/* Title & optional outside line */}
      <div className="space-y-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="title"
          className="w-full bg-transparent font-serif text-4xl sm:text-5xl tracking-tight text-[var(--tc-ink)] placeholder:text-[var(--tc-muted)]/35 focus:outline-none"
        />
        <input
          type="text"
          value={openingMessage}
          onChange={(e) => setOpeningMessage(e.target.value)}
          placeholder="a short line visible on the outside before it opens (optional)"
          className="w-full bg-transparent text-sm text-[var(--tc-muted)] placeholder:text-[var(--tc-muted)]/45 focus:outline-none"
        />
      </div>

      {/* Medium-style Inline Block Stream */}
      <div className="space-y-5 pt-2">
        {blocks.map((block, idx) => (
          <div key={block.id} className="group relative">
            {/* Clean outer-margin block controls (zero overlap with voicemail/cards) */}
            {blocks.length > 1 && (
              <div className="hidden sm:flex items-center gap-1 absolute left-full ml-3 top-2.5 whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  aria-label="move up"
                  onClick={() => moveBlock(idx, -1)}
                  className="p-1 text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="move down"
                  onClick={() => moveBlock(idx, 1)}
                  className="p-1 text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="remove block"
                  onClick={() => void removeBlock(block)}
                  className="p-1 text-[var(--tc-muted)] hover:text-[#d9776c] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {block.type === "paragraph" && (() => {
              const rowCount = Math.max(
                idx === 0 && blocks.length === 1 ? 5 : 2,
                block.text.split("\n").length +
                  Math.floor(block.text.length / 68)
              );
              return (
                <textarea
                  rows={rowCount}
                  value={block.text}
                  onFocus={() => setInsertAfterIndex(idx)}
                  onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                  placeholder={
                    idx === 0
                      ? "tell your story, or click + below to drop a voicemail, photo, or song..."
                      : "continue writing..."
                  }
                  style={{
                    lineHeight: "34px",
                    minHeight: `${rowCount * 34}px`,
                  }}
                  className={cn(
                    "w-full bg-transparent focus:outline-none resize-none placeholder:text-[var(--tc-muted)]/35",
                    getWritingFont(letterFont).styleClass
                  )}
                />
              );
            })()}

            {block.type === "photo" && (
              <figure className="my-4 space-y-2">
                {block.url && (
                  <div className="overflow-hidden rounded-lg bg-[var(--tc-elevated)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={block.url}
                      alt={block.caption || "photo"}
                      className="w-full max-h-[520px] object-cover editorial-photo"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between gap-4 text-xs text-[var(--tc-muted)] tc-lower">
                  <input
                    type="text"
                    value={block.caption ?? ""}
                    onChange={(e) =>
                      updateBlock(block.id, { caption: e.target.value })
                    }
                    placeholder="type a caption for this photo..."
                    className="flex-1 bg-transparent text-center focus:outline-none placeholder:text-[var(--tc-muted)]/50"
                  />
                  <button
                    type="button"
                    onClick={() => setCoverMediaId(block.mediaId)}
                    className={cn(
                      "shrink-0 cursor-pointer",
                      coverMediaId === block.mediaId
                        ? "text-[var(--tc-ink)] underline"
                        : "hover:text-[var(--tc-ink)]"
                    )}
                  >
                    {coverMediaId === block.mediaId ? "cover" : "set cover"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeBlock(block)}
                    className="sm:hidden text-[#d9776c]"
                  >
                    remove
                  </button>
                </div>
              </figure>
            )}

            {block.type === "audio" && (
              <div className="my-3 space-y-1.5">
                {block.url && (
                  <EditorialAudioPlayer
                    src={block.url}
                    label={block.caption || "voicemail"}
                  />
                )}
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    value={block.caption ?? ""}
                    onChange={(e) =>
                      updateBlock(block.id, { caption: e.target.value })
                    }
                    placeholder="label this voicemail (optional)..."
                    className="flex-1 bg-transparent text-xs text-[var(--tc-muted)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void removeBlock(block)}
                    className="sm:hidden text-xs text-[#d9776c]"
                  >
                    remove
                  </button>
                </div>
              </div>
            )}

            {block.type === "video" && (
              <figure className="my-4 space-y-2">
                {block.url && (
                  <video
                    src={block.url}
                    controls
                    className="w-full max-h-[420px] rounded-lg bg-black"
                  />
                )}
                <input
                  type="text"
                  value={block.caption ?? ""}
                  onChange={(e) =>
                    updateBlock(block.id, { caption: e.target.value })
                  }
                  placeholder="caption (optional)..."
                  className="w-full bg-transparent text-center text-xs text-[var(--tc-muted)] focus:outline-none"
                />
              </figure>
            )}

            {block.type === "song" && (
              <div className="my-3">
                <SongCard
                  title={block.title}
                  artist={block.artist}
                  url={block.url}
                  artworkUrl={block.artworkUrl}
                  previewUrl={block.previewUrl}
                  provider={block.provider}
                  note={block.note}
                  editableNote
                  onNoteChange={(val) => updateBlock(block.id, { note: val })}
                  onRemove={() => void removeBlock(block)}
                />
              </div>
            )}

            {block.type === "file" && (
              <div className="my-2 py-2.5 px-4 rounded-xl bg-[var(--tc-elevated)] hairline flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 truncate">
                  <FileText className="w-4 h-4 text-[var(--tc-muted)]" />
                  <span className="truncate">{block.filename}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void removeBlock(block)}
                  className="text-xs text-[var(--tc-muted)] hover:text-[#d9776c] cursor-pointer"
                >
                  remove
                </button>
              </div>
            )}

            {block.type === "divider" && (
              <div className="py-4 text-center tracking-[0.5em] text-[var(--tc-muted)] select-none">
                ···
              </div>
            )}
          </div>
        ))}

        {/* Medium iconic circular `+` insertion bar */}
        <div className="pt-2 flex flex-wrap items-center gap-3 tc-lower">
          <button
            type="button"
            aria-label="add block"
            onClick={() => {
              setInsertAfterIndex(blocks.length - 1);
              setPlusMenuOpen((v) => !v);
            }}
            className={cn(
              "w-8 h-8 rounded-full hairline flex items-center justify-center transition-transform cursor-pointer",
              plusMenuOpen
                ? "rotate-45 border-[var(--tc-ink)] text-[var(--tc-ink)]"
                : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)] hover:border-[var(--tc-ink)]"
            )}
          >
            <Plus className="w-4 h-4" />
          </button>

          <AnimatePresence>
            {plusMenuOpen && (
              <motion.div
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.16 }}
                className="flex flex-wrap items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowVoicemailBar(true);
                    setShowSongPicker(false);
                    setPlusMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>voicemail</span>
                </button>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSongPicker(true);
                    setShowVoicemailBar(false);
                    setPlusMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                >
                  <Music2 className="w-3.5 h-3.5" />
                  <span>song</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>file</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    insertBlockAt(
                      { id: makeId(), type: "divider" },
                      insertAfterIndex
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                  <span>break</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {!plusMenuOpen && !showVoicemailBar && !showSongPicker && (
            <span className="text-xs text-[var(--tc-muted)]">
              add a photo, voicemail, video, or song
            </span>
          )}
        </div>

        {/* Big clean Tap-to-Record Voicemail Widget */}
        {showVoicemailBar && (
          <VoicemailRecorder
            busy={uploading}
            onRecordingChange={setRecording}
            onAudioLevel={setAudioLevel}
            onRecorded={(file, name) => uploadMediaAndInsert(file, "audio", name)}
            onClose={() => setShowVoicemailBar(false)}
          />
        )}

        {/* 1-Step Song Picker (paste link or search) */}
        {showSongPicker && (
          <SongPicker
            onCancel={() => setShowSongPicker(false)}
            onSelect={(track) => {
              insertBlockAt(
                {
                  id: makeId(),
                  type: "song",
                  title: track.title,
                  artist: track.artist,
                  url: track.url,
                  artworkUrl: track.artworkUrl,
                  previewUrl: track.previewUrl,
                  provider: track.provider,
                  note: "",
                },
                insertAfterIndex
              );
              setShowSongPicker(false);
            }}
          />
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-[#d9776c] tc-lower">
          {error}
        </p>
      )}

      {/* Medium-style Publish / Seal Sheet */}
      <AnimatePresence>
        {sealSheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSealSheetOpen(false)}
            className="fixed inset-0 z-50 bg-[var(--tc-backdrop)] backdrop-blur-sm flex items-center justify-center p-4 tc-lower"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-xl bg-[var(--tc-elevated)] border border-[var(--tc-hairline-strong)] shadow-[var(--tc-shadow)] p-6 sm:p-7 space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl">when should this open?</h2>
                <button
                  type="button"
                  onClick={() => setSealSheetOpen(false)}
                  className="text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: "tomorrow", days: 1 },
                    { label: "1 week", days: 7 },
                    { label: "1 month", days: 30 },
                    { label: "6 months", days: 180 },
                    { label: "1 year", days: 365 },
                    { label: "5 years", days: 1825 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => applyPresetOffset(p.days)}
                      className="px-3 py-1 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => applyPresetOffset(0, true)}
                    className={cn(
                      "px-3 py-1 text-xs rounded-full hairline cursor-pointer",
                      instantReveal
                        ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] border-transparent"
                        : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                    )}
                  >
                    open today
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <input
                    type="date"
                    aria-label="open date"
                    value={unlockDateKey}
                    onChange={(e) => {
                      setInstantReveal(false);
                      setUnlockDateKey(e.target.value);
                    }}
                    className="bg-transparent py-1.5 hairline-b text-sm focus:outline-none"
                  />
                  <span className="text-xs text-[var(--tc-muted)]">
                    {instantReveal ? "ready today" : formatLongDate(unlockDateKey)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1 block">
                  <span className="text-xs text-[var(--tc-muted)]">
                    collection
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-[var(--tc-surface)] py-1.5 px-2.5 rounded-lg text-xs hairline focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c.toLowerCase()}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs text-[var(--tc-muted)]">
                    milestone
                  </span>
                  <select
                    value={milestoneType}
                    onChange={(e) =>
                      setMilestoneType(e.target.value as MilestoneType)
                    }
                    className="w-full bg-[var(--tc-surface)] py-1.5 px-2.5 rounded-lg text-xs hairline focus:outline-none"
                  >
                    <option value="none">none</option>
                    <option value="birthday">birthday</option>
                    <option value="anniversary">anniversary</option>
                    <option value="graduation">graduation</option>
                    <option value="new_year">new year</option>
                    <option value="custom">custom</option>
                  </select>
                </label>
              </div>

              {milestoneType !== "none" && (
                <input
                  type="text"
                  value={milestoneLabel}
                  onChange={(e) => setMilestoneLabel(e.target.value)}
                  placeholder="milestone name (e.g. our anniversary)"
                  className="w-full bg-transparent py-1.5 hairline-b text-xs focus:outline-none"
                />
              )}

              <div className="space-y-2 pt-1 hairline-t">
                <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer text-sm">
                  <span>share with someone</span>
                  <input
                    type="checkbox"
                    checked={isCollaborative}
                    onChange={(e) => setIsCollaborative(e.target.checked)}
                  />
                </label>
                {isCollaborative && (
                  <div className="space-y-1.5">
                    <select
                      value={visibilityMode}
                      onChange={(e) =>
                        setVisibilityMode(e.target.value as VisibilityMode)
                      }
                      className="w-full bg-[var(--tc-surface)] py-1.5 px-2.5 rounded-lg text-xs hairline focus:outline-none"
                    >
                      <option value="private_envelopes">
                        private individual envelopes
                      </option>
                      <option value="shared_open">
                        shared open while writing
                      </option>
                    </select>
                    <p className="text-xs text-[var(--tc-muted)]">
                      {visibilityMode === "private_envelopes"
                        ? "each person's story stays private until the reveal date."
                        : "contributors can read each other's drafts."}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSealSheetOpen(false)}
                  className="text-xs text-[var(--tc-muted)] cursor-pointer"
                >
                  back
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void submitCapsule("seal")}
                  className="px-6 py-2 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 cursor-pointer"
                >
                  {saving ? "sealing..." : "seal capsule"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
