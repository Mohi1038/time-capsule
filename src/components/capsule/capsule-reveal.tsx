"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Download,
  Link2,
  Lock,
  RotateCcw,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { PipMascot } from "@/components/mascot/pip-mascot";
import { useAuth } from "@/components/providers/auth-provider";
import { EditorialAudioPlayer } from "@/components/ui/editorial-audio-player";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SongCard } from "@/components/ui/song-card";
import { getWritingFont } from "@/lib/writing-fonts";
import type { CapsuleMedia, CapsuleView, LetterFont } from "@/lib/types";
import {
  cn,
  formatLongDate,
  formatRelativeUnlock,
  formatShortDate,
} from "@/lib/utils";

interface CapsuleRevealProps {
  initialView: CapsuleView;
  currentUserId: string;
}

export function CapsuleReveal({
  initialView,
  currentUserId,
}: CapsuleRevealProps) {
  const router = useRouter();
  const { user } = useAuth();
  const isSample = Boolean(user?.isDemoAccount);
  const prefersReduced = useReducedMotion();

  const [view, setView] = useState<CapsuleView>(initialView);
  const [revealPhase, setRevealPhase] = useState<
    "sealed_envelope" | "unsealing" | "opened_spread"
  >(() =>
    initialView.capsule.status === "opened"
      ? "opened_spread"
      : "sealed_envelope"
  );
  const [activeAuthorId, setActiveAuthorId] = useState<string>(
    initialView.contributions[0]?.authorId ?? currentUserId
  );
  const [lightboxMedia, setLightboxMedia] = useState<{
    url: string;
    caption?: string;
  } | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);

  const [showContribEditor, setShowContribEditor] = useState(false);
  const [cLetter, setCLetter] = useState(
    initialView.myContribution?.letterBody ?? ""
  );
  const [cFont, setCFont] = useState<LetterFont>(
    initialView.myContribution?.letterFont ?? "serif"
  );
  const [cSongTitle, setCSongTitle] = useState(
    initialView.myContribution?.music?.title ?? ""
  );
  const [cSongArtist, setCSongArtist] = useState(
    initialView.myContribution?.music?.artist ?? ""
  );
  const [cMedia, setCMedia] = useState<CapsuleMedia[]>(initialView.myMedia);
  const [cSaving, setCSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { capsule } = view;
  const isReadyToOpen = capsule.status === "sealed" && view.isUnlockable;

  const handleBreakSeal = async (skipAnimation = false) => {
    setError(null);
    if (!skipAnimation && !prefersReduced) {
      setRevealPhase("unsealing");
    }

    try {
      const res = await fetch(`/api/capsules/${capsule.id}/open`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        capsule?: CapsuleView;
        error?: string;
      };
      if (!res.ok || !data.capsule) {
        setRevealPhase("sealed_envelope");
        setError((data.error ?? "could not open capsule.").toLowerCase());
        return;
      }

      if (!skipAnimation && !prefersReduced) {
        await new Promise((r) => setTimeout(r, 1200));
      }
      setView(data.capsule);
      setActiveAuthorId(
        data.capsule.contributions[0]?.authorId ?? currentUserId
      );
      setRevealPhase("opened_spread");
    } catch {
      setRevealPhase("sealed_envelope");
      setError("network error while opening.");
    }
  };

  const handleReplay = () => {
    if (prefersReduced) return;
    setRevealPhase("unsealing");
    setTimeout(() => {
      setRevealPhase("opened_spread");
    }, 1150);
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteBusy(true);
    try {
      const res = await fetch(`/api/capsules/${capsule.id}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invitedEmail: inviteEmail.trim() || undefined,
          expiresInDays: 14,
          permission:
            capsule.visibilityMode === "shared_open"
              ? "contribute_shared"
              : "contribute_private",
        }),
      });
      const data = (await res.json()) as {
        invitation?: { token: string };
      };
      if (res.ok && data.invitation) {
        const origin =
          typeof window !== "undefined" ? window.location.origin : "";
        setInviteUrl(`${origin}/invite/${data.invitation.token}`);
        setInviteEmail("");
      }
    } finally {
      setInviteBusy(false);
    }
  };

  const handleUploadContribPhoto = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", "photo");
    fd.append("capsuleId", capsule.id);
    const res = await fetch("/api/media", { method: "POST", body: fd });
    if (res.ok) {
      const d = (await res.json()) as { media: CapsuleMedia };
      setCMedia((prev) => [...prev, d.media]);
    }
  };

  const handleSaveContribution = async (seal: boolean) => {
    setCSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/capsules/${capsule.id}/contributions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          letterBody: cLetter,
          letterFont: cFont,
          music: cSongTitle.trim()
            ? {
                title: cSongTitle.trim(),
                artist: cSongArtist.trim(),
                url: "",
                note: "",
                provider: "other",
              }
            : null,
          mediaIds: cMedia.map((m) => m.id),
          seal,
        }),
      });
      const data = (await res.json()) as {
        capsule?: CapsuleView;
        error?: string;
      };
      if (!res.ok || !data.capsule) {
        setError((data.error ?? "failed to save.").toLowerCase());
        return;
      }
      setView(data.capsule);
      setShowContribEditor(false);
    } finally {
      setCSaving(false);
    }
  };

  const handleDeleteCapsule = async () => {
    const res = await fetch(`/api/capsules/${capsule.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      router.push("/capsules");
    }
  };

  const contributions = view.contributions;
  const activeContribution =
    contributions.find((c) => c.authorId === activeAuthorId) ??
    contributions[0] ??
    null;

  const activeMedia =
    contributions.length > 1 && activeContribution
      ? view.media.filter(
          (m) =>
            m.contributionId === activeContribution.id ||
            m.ownerId === activeContribution.authorId
        )
      : view.media;

  const activePhotos = activeMedia.filter((m) => m.kind === "photo");
  const activeAudios = activeMedia.filter((m) => m.kind === "audio");
  const activeVideos = activeMedia.filter((m) => m.kind === "video");
  const activeFiles = activeMedia.filter((m) => m.kind === "file");

  const myContributorRow = view.contributors.find(
    (c) => c.userId === currentUserId
  );
  const canAddOwnEnvelope =
    capsule.isCollaborative &&
    capsule.status !== "opened" &&
    myContributorRow?.status !== "contributed";

  return (
    <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-10 tc-lower">
      {/* Quiet top bar */}
      <div className="flex items-center justify-between gap-4 pb-4 hairline-b">
        <Link
          href="/capsules"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>capsules</span>
        </Link>

        <div className="flex items-center gap-4">
          {capsule.entryKind === "journal" && view.myRole === "owner" && (
            <Link
              href={`/compose/${capsule.id}`}
              className="text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
            >
              edit
            </Link>
          )}
          {revealPhase === "opened_spread" &&
            capsule.entryKind !== "journal" &&
            !prefersReduced && (
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex items-center gap-1 text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>replay</span>
              </button>
            )}
          {view.myRole === "owner" && !isSample && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              aria-label="delete capsule"
              className="text-[var(--tc-muted)] hover:text-[#d9776c] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* PHASE 1 & 2: Sealed Envelope or Quiet Unveil */}
      {revealPhase !== "opened_spread" && (
        <div className="py-6 sm:py-10 space-y-12">
          <div className="space-y-8 text-center">
            {isReadyToOpen && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleBreakSeal(true)}
                  className="text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
                >
                  skip →
                </button>
              </div>
            )}

            {view.coverUrl && (
              <div className="aspect-[16/10] max-w-md mx-auto overflow-hidden rounded-lg bg-[var(--tc-elevated)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={view.coverUrl}
                  alt={capsule.title}
                  className="w-full h-full object-cover editorial-photo"
                />
              </div>
            )}

            <div className="space-y-3">
              <p className="text-xs text-[var(--tc-muted)]">
                {capsule.category}
                {capsule.milestoneLabel ? ` · ${capsule.milestoneLabel}` : ""}
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl tracking-tight">
                {capsule.title}
              </h1>
              <p className="text-xs text-[var(--tc-muted)]">
                sealed {formatShortDate(capsule.sealedAt ?? capsule.createdAt)} ·{" "}
                {isReadyToOpen
                  ? "ready to open"
                  : `opens ${formatLongDate(capsule.unlockAt)} (${formatRelativeUnlock(
                      capsule.unlockAt
                    )})`}
              </p>
            </div>

            {capsule.openingMessage && (
              <p className="font-serif italic text-xl text-[var(--tc-muted)] max-w-lg mx-auto">
                “{capsule.openingMessage}”
              </p>
            )}

            <div className="flex flex-col items-center gap-4 pt-2">
              <PipMascot
                size="md"
                state={
                  revealPhase === "unsealing"
                    ? "celebrating"
                    : isReadyToOpen
                    ? "waking"
                    : "waiting"
                }
                showWhisper={false}
              />

              {isReadyToOpen ? (
                <motion.button
                  type="button"
                  disabled={revealPhase === "unsealing"}
                  onClick={() => void handleBreakSeal(false)}
                  whileHover={!prefersReduced ? { scale: 1.04 } : undefined}
                  whileTap={!prefersReduced ? { scale: 0.96 } : undefined}
                  className="px-8 py-3 rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] text-sm cursor-pointer"
                >
                  {revealPhase === "unsealing" ? "opening..." : "open capsule"}
                </motion.button>
              ) : (
                <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full hairline text-xs text-[var(--tc-muted)]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>sealed until {formatLongDate(capsule.unlockAt)}</span>
                </span>
              )}
            </div>

            {error && (
              <p role="alert" className="text-sm text-[#d9776c]">
                {error}
              </p>
            )}
          </div>

          {/* Collaborative details while sealed */}
          {(capsule.isCollaborative || view.myRole === "owner") && (
            <div className="pt-8 hairline-t space-y-6">
              <div className="space-y-3">
                <h2 className="font-serif text-xl flex items-center gap-2">
                  <Users className="w-4 h-4 text-[var(--tc-muted)]" />
                  <span>envelopes inside</span>
                </h2>
                <p className="text-xs text-[var(--tc-muted)] leading-relaxed">
                  {capsule.visibilityMode === "private_envelopes"
                    ? "private individual envelopes: each person's story, photos, and voicemails stay hidden until the open date."
                    : "shared open: contributors can read shared entries while preparing."}
                </p>
                <div className="divide-y divide-[var(--tc-hairline)]">
                  {view.contributors.map((c) => (
                    <div
                      key={c.id}
                      className="py-2.5 flex items-center justify-between text-sm"
                    >
                      <span>
                        {c.displayName}{" "}
                        <span className="text-xs text-[var(--tc-muted)]">
                          ({c.role})
                        </span>
                      </span>
                      <span className="text-xs text-[var(--tc-muted)]">
                        {c.status === "contributed" ? "sealed" : "joined"}
                      </span>
                    </div>
                  ))}
                </div>

                {canAddOwnEnvelope && !isSample && (
                  <button
                    type="button"
                    onClick={() => setShowContribEditor((v) => !v)}
                    className="px-4 py-1.5 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] cursor-pointer"
                  >
                    {showContribEditor
                      ? "hide my envelope"
                      : "add my envelope"}
                  </button>
                )}
              </div>

              {view.myRole === "owner" && !isSample && (
                <div className="pt-4 hairline-t space-y-3">
                  <h2 className="font-serif text-xl flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-[var(--tc-muted)]" />
                    <span>invite someone</span>
                  </h2>
                  <form
                    onSubmit={handleCreateInvite}
                    className="flex flex-wrap items-center gap-3"
                  >
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="optional email (or leave blank for link)"
                      className="flex-1 min-w-[200px] bg-transparent py-1.5 hairline-b text-sm focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={inviteBusy}
                      className="px-4 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                    >
                      {inviteBusy ? "creating..." : "create invite link"}
                    </button>
                  </form>

                  {inviteUrl && (
                    <div className="p-3 rounded-lg bg-[var(--tc-elevated)] hairline flex items-center justify-between gap-2">
                      <span className="text-xs truncate text-[var(--tc-muted)]">
                        {inviteUrl}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(inviteUrl);
                          setInviteCopied(true);
                          setTimeout(() => setInviteCopied(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 text-xs shrink-0 cursor-pointer"
                      >
                        {inviteCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {showContribEditor && canAddOwnEnvelope && (
            <div className="p-5 rounded-xl bg-[var(--tc-elevated)] hairline space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl">your private envelope</h3>
                <button
                  type="button"
                  onClick={() =>
                    setCFont((f) => (f === "serif" ? "handwriting" : "serif"))
                  }
                  className="text-xs text-[var(--tc-muted)] cursor-pointer"
                >
                  {cFont === "serif" ? "serif" : "handwritten"}
                </button>
              </div>
              <textarea
                rows={6}
                value={cLetter}
                onChange={(e) => setCLetter(e.target.value)}
                placeholder="write your own story for the reveal day..."
                className={cn(
                  "w-full bg-transparent py-2 hairline-b focus:outline-none resize-y",
                  cFont === "handwriting"
                    ? "font-[family-name:var(--font-caveat)] text-2xl"
                    : "font-serif text-xl"
                )}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={cSongTitle}
                  onChange={(e) => setCSongTitle(e.target.value)}
                  placeholder="song title (optional)"
                  className="bg-transparent py-1.5 hairline-b text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={cSongArtist}
                  onChange={(e) => setCSongArtist(e.target.value)}
                  placeholder="artist (optional)"
                  className="bg-transparent py-1.5 hairline-b text-xs focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>add photo ({cMedia.length})</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadContribPhoto(f);
                    }}
                  />
                </label>

                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={cSaving}
                    onClick={() => void handleSaveContribution(false)}
                    className="px-4 py-1.5 text-xs rounded-full hairline cursor-pointer"
                  >
                    save draft
                  </button>
                  <button
                    type="button"
                    disabled={cSaving}
                    onClick={() => void handleSaveContribution(true)}
                    className="px-5 py-1.5 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] cursor-pointer"
                  >
                    seal my envelope
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PHASE 3: Pure Medium-Style Opened Story Reading */}
      {revealPhase === "opened_spread" && (
        <motion.article
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-10 pb-12"
        >
          <header className="space-y-4 pb-6 hairline-b">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <h1 className="font-serif text-4xl sm:text-5xl tracking-tight leading-[1.1]">
                  {capsule.title}
                </h1>
                {capsule.openingMessage && (
                  <p className="text-lg text-[var(--tc-muted)] leading-relaxed">
                    {capsule.openingMessage}
                  </p>
                )}
                <p className="text-xs text-[var(--tc-slate)] pt-1">
                  {activeContribution?.authorName ?? view.ownerName} ·{" "}
                  {capsule.entryKind === "journal"
                    ? `journal · ${formatLongDate(capsule.createdAt)}`
                    : `sealed ${formatShortDate(
                        capsule.sealedAt ?? capsule.createdAt
                      )} · opened ${formatLongDate(
                        capsule.openedAt ?? capsule.unlockAt
                      )}`}
                </p>
              </div>
              <PipMascot size="sm" state="celebrating" showWhisper={false} />
            </div>
          </header>

          {contributions.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pb-2">
              {contributions.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveAuthorId(c.authorId)}
                  className={cn(
                    "px-4 py-1.5 text-xs rounded-full cursor-pointer transition-colors",
                    activeContribution?.id === c.id
                      ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
                      : "hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                  )}
                >
                  {c.authorName}
                </button>
              ))}
            </div>
          )}

          {/* Render Medium inline blocks when available, else fallback cleanly to letterBody + media */}
          {activeContribution?.blocks && activeContribution.blocks.length > 0 ? (
            <div className="space-y-6">
              {activeContribution.blocks.map((block) => {
                if (block.type === "paragraph") {
                  return (
                    <p
                      key={block.id}
                      style={{ lineHeight: "34px" }}
                      className={cn(
                        "whitespace-pre-wrap text-[var(--tc-ink)]",
                        getWritingFont(activeContribution.letterFont).styleClass
                      )}
                    >
                      {block.text}
                    </p>
                  );
                }

                if (block.type === "photo" && block.url) {
                  return (
                    <figure key={block.id} className="my-6 space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxMedia({
                            url: block.url!,
                            caption: block.caption,
                          })
                        }
                        className="block w-full overflow-hidden rounded-lg bg-[var(--tc-elevated)] cursor-zoom-in"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={block.url}
                          alt={block.caption || "photograph"}
                          className="w-full max-h-[540px] object-cover editorial-photo"
                        />
                      </button>
                      {block.caption && (
                        <figcaption className="text-center text-xs text-[var(--tc-muted)]">
                          {block.caption}
                        </figcaption>
                      )}
                    </figure>
                  );
                }

                if (block.type === "audio" && block.url) {
                  return (
                    <EditorialAudioPlayer
                      key={block.id}
                      src={block.url}
                      label={block.caption || "voicemail"}
                    />
                  );
                }

                if (block.type === "video" && block.url) {
                  return (
                    <figure key={block.id} className="my-6 space-y-2">
                      <video
                        src={block.url}
                        controls
                        className="w-full max-h-[440px] rounded-lg bg-black"
                      />
                      {block.caption && (
                        <figcaption className="text-center text-xs text-[var(--tc-muted)]">
                          {block.caption}
                        </figcaption>
                      )}
                    </figure>
                  );
                }

                if (block.type === "song" && block.title) {
                  return (
                    <SongCard
                      key={block.id}
                      title={block.title}
                      artist={block.artist}
                      url={block.url}
                      artworkUrl={block.artworkUrl}
                      previewUrl={block.previewUrl}
                      provider={block.provider}
                      note={block.note}
                    />
                  );
                }

                if (block.type === "file" && block.url) {
                  return (
                    <a
                      key={block.id}
                      href={block.url}
                      download={block.filename}
                      className="flex items-center justify-between py-2.5 px-4 rounded-xl hairline text-sm hover:border-[var(--tc-ink)]"
                    >
                      <span>{block.filename}</span>
                      <Download className="w-4 h-4" />
                    </a>
                  );
                }

                if (block.type === "divider") {
                  return (
                    <div
                      key={block.id}
                      className="py-4 text-center tracking-[0.5em] text-[var(--tc-muted)]"
                    >
                      ···
                    </div>
                  );
                }

                return null;
              })}
            </div>
          ) : (
            <div className="space-y-8">
              {activeContribution && activeContribution.letterBody.trim() && (
                <div
                  style={{ lineHeight: "34px" }}
                  className={cn(
                    "whitespace-pre-wrap text-[var(--tc-ink)]",
                    getWritingFont(activeContribution.letterFont).styleClass
                  )}
                >
                  {activeContribution.letterBody}
                </div>
              )}

              {activePhotos.map((p) =>
                p.url ? (
                  <figure key={p.id} className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxMedia({ url: p.url!, caption: p.caption })
                      }
                      className="block w-full overflow-hidden rounded-lg bg-[var(--tc-elevated)] cursor-zoom-in"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.url}
                        alt={p.caption || p.filename}
                        className="w-full max-h-[540px] object-cover editorial-photo"
                      />
                    </button>
                    {p.caption && (
                      <figcaption className="text-center text-xs text-[var(--tc-muted)]">
                        {p.caption}
                      </figcaption>
                    )}
                  </figure>
                ) : null
              )}

              {activeAudios.map((a) =>
                a.url ? (
                  <EditorialAudioPlayer
                    key={a.id}
                    src={a.url}
                    label={a.caption || "voicemail"}
                  />
                ) : null
              )}

              {activeVideos.map((v) =>
                v.url ? (
                  <video
                    key={v.id}
                    src={v.url}
                    controls
                    className="w-full max-h-[420px] rounded-lg bg-black"
                  />
                ) : null
              )}

              {activeContribution?.music?.title && (
                <SongCard
                  title={activeContribution.music.title}
                  artist={activeContribution.music.artist}
                  url={activeContribution.music.url}
                  artworkUrl={activeContribution.music.artworkUrl}
                  previewUrl={activeContribution.music.previewUrl}
                  provider={activeContribution.music.provider}
                  note={activeContribution.music.note}
                />
              )}

              {activeFiles.map((f) => (
                <a
                  key={f.id}
                  href={f.url}
                  download={f.filename}
                  className="flex items-center justify-between py-2.5 px-4 rounded-xl hairline text-sm"
                >
                  <span>{f.filename}</span>
                  <Download className="w-4 h-4" />
                </a>
              ))}
            </div>
          )}
        </motion.article>
      )}

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxMedia && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxMedia(null)}
            className="fixed inset-0 z-50 bg-[var(--tc-backdrop)] backdrop-blur-md flex flex-col items-center justify-center p-6"
          >
            <button
              type="button"
              aria-label="close photo"
              onClick={() => setLightboxMedia(null)}
              className="self-end mb-4 p-2 text-[#e6e4de] cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxMedia.url}
              alt={lightboxMedia.caption || "photo"}
              className="max-h-[78vh] max-w-full object-contain editorial-photo rounded"
              onClick={(e) => e.stopPropagation()}
            />
            {lightboxMedia.caption && (
              <p className="mt-3 text-sm text-[#e6e4de]">
                {lightboxMedia.caption}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="delete this capsule?"
        description="its stories, photos, and voicemails will be removed permanently."
        confirmLabel="delete"
        destructive
        onConfirm={handleDeleteCapsule}
        onClose={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
