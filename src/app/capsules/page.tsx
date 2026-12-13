"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import {
  Camera,
  Check,
  ChevronDown,
  Feather,
  Mic,
  Music2,
  Search,
  X,
} from "lucide-react";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { useAuth } from "@/components/providers/auth-provider";
import type { CapsuleView } from "@/lib/types";
import { cn, formatRelativeUnlock, formatShortDate } from "@/lib/utils";

type StatusFilter =
  | "all"
  | "journal"
  | "ready"
  | "sealed"
  | "draft"
  | "shared";

export default function CapsulesArchivePage() {
  const { user, loading } = useAuth();
  const [capsules, setCapsules] = useState<CapsuleView[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [collectionMenuOpen, setCollectionMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [layoutMode, setLayoutMode] = useState<"editorial" | "timeline">(
    "editorial"
  );
  const [fetching, setFetching] = useState(false);

  const loadCapsules = useCallback(async () => {
    if (!user) return;
    setFetching(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (categoryFilter !== "all") params.set("category", categoryFilter);
      if (query.trim()) params.set("q", query.trim());
      const res = await fetch(`/api/capsules?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = (await res.json()) as { capsules: CapsuleView[] };
        setCapsules(d.capsules ?? []);
      }
    } finally {
      setFetching(false);
    }
  }, [user, statusFilter, categoryFilter, query]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadCapsules();
    }, 0);
    return () => clearTimeout(id);
  }, [loadCapsules]);

  const timelineGroups = useMemo(() => {
    const groups = new Map<string, CapsuleView[]>();
    const sorted = [...capsules].sort(
      (a, b) => Date.parse(b.capsule.unlockAt) - Date.parse(a.capsule.unlockAt)
    );
    for (const item of sorted) {
      const year = item.capsule.unlockAt.slice(0, 4) || "undated";
      const list = groups.get(year) ?? [];
      list.push(item);
      groups.set(year, list);
    }
    return Array.from(groups.entries());
  }, [capsules]);

  if (loading) {
    return (
      <EditorialShell>
        <div className="max-w-[740px] mx-auto px-5 sm:px-8 py-20 text-sm text-[var(--tc-muted)] tc-lower">
          loading...
        </div>
      </EditorialShell>
    );
  }

  if (!user) {
    return (
      <EditorialShell>
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 space-y-4 tc-lower">
          <h1 className="font-serif text-3xl">entries &amp; capsules</h1>
          <p className="text-sm text-[var(--tc-muted)]">
            sign in to browse your daily journal entries, drafts, and sealed
            capsules.
          </p>
          <Link
            href="/auth?next=/capsules"
            className="inline-block px-5 py-2 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
          >
            enter
          </Link>
        </div>
      </EditorialShell>
    );
  }

  return (
    <EditorialShell>
      <div className="max-w-[760px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8 tc-lower">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 hairline-b">
          <div className="space-y-1">
            <h1 className="font-serif text-4xl tracking-tight">
              entries &amp; capsules
            </h1>
            <p className="text-xs text-[var(--tc-muted)]">
              daily journal stories, drafts, and letters waiting for later
            </p>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <div className="inline-flex rounded-full bg-[var(--tc-elevated)] p-0.5 hairline">
              <button
                type="button"
                onClick={() => setLayoutMode("editorial")}
                className={cn(
                  "px-3 py-1 rounded-full cursor-pointer transition-colors",
                  layoutMode === "editorial"
                    ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
                    : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                )}
              >
                list
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode("timeline")}
                className={cn(
                  "px-3 py-1 rounded-full cursor-pointer transition-colors",
                  layoutMode === "timeline"
                    ? "bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
                    : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                )}
              >
                timeline
              </button>
            </div>

            <Link
              href="/compose"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90"
            >
              <Feather className="w-3.5 h-3.5" />
              <span>write</span>
            </Link>
          </div>
        </div>

        {/* Modern Clean Filter Strip */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["all", "all"],
                  ["journal", "journal"],
                  ["ready", "ready"],
                  ["sealed", "sealed"],
                  ["draft", "drafts"],
                  ["shared", "shared"],
                ] as [StatusFilter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStatusFilter(id)}
                  className={cn(
                    "px-3 py-1 text-xs rounded-full transition-colors cursor-pointer",
                    statusFilter === id
                      ? "bg-[var(--tc-surface)] text-[var(--tc-ink)] hairline"
                      : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {/* Sleek Popover Collection Picker (replaces native <select>) */}
              <Popover.Root
                open={collectionMenuOpen}
                onOpenChange={setCollectionMenuOpen}
              >
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-[var(--tc-elevated)] hairline text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
                  >
                    <span>
                      {categoryFilter === "all"
                        ? "all collections"
                        : categoryFilter.toLowerCase()}
                    </span>
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 w-52 p-1.5 rounded-xl bg-[var(--tc-elevated)] border border-[var(--tc-hairline-strong)] shadow-[var(--tc-shadow)] tc-lower"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter("all");
                        setCollectionMenuOpen(false);
                      }}
                      className="w-full px-3 py-1.5 rounded-lg flex items-center justify-between text-xs hover:bg-[var(--tc-surface)] cursor-pointer"
                    >
                      <span>all collections</span>
                      {categoryFilter === "all" && (
                        <Check className="w-3.5 h-3.5 text-[var(--tc-accent)]" />
                      )}
                    </button>
                    {user.customCategories.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setCategoryFilter(c);
                          setCollectionMenuOpen(false);
                        }}
                        className="w-full px-3 py-1.5 rounded-lg flex items-center justify-between text-xs hover:bg-[var(--tc-surface)] cursor-pointer"
                      >
                        <span className="truncate">{c.toLowerCase()}</span>
                        {categoryFilter === c && (
                          <Check className="w-3.5 h-3.5 text-[var(--tc-accent)]" />
                        )}
                      </button>
                    ))}
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>

              {/* Inline Search Pill */}
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--tc-elevated)] hairline focus-within:border-[var(--tc-ink)]/40">
                <Search className="w-3.5 h-3.5 text-[var(--tc-muted)] shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="search..."
                  className="bg-transparent text-xs focus:outline-none w-28 sm:w-40 placeholder:text-[var(--tc-muted)]/60"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="clear search"
                    onClick={() => setQuery("")}
                    className="text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {fetching && capsules.length === 0 ? (
          <p className="text-sm text-[var(--tc-muted)] py-8">loading...</p>
        ) : capsules.length === 0 ? (
          <div className="py-12 space-y-3">
            <p className="font-serif text-2xl text-[var(--tc-muted)]">
              nothing here yet.
            </p>
            <Link
              href="/compose"
              className="inline-block text-xs underline underline-offset-4"
            >
              write your first entry →
            </Link>
          </div>
        ) : layoutMode === "editorial" ? (
          <div className="divide-y divide-[var(--tc-hairline)]">
            {capsules.map((v) => {
              const href =
                v.capsule.status === "draft"
                  ? `/compose/${v.capsule.id}`
                  : `/capsules/${v.capsule.id}`;
              const isReady = v.capsule.status === "sealed" && v.isUnlockable;
              const isJournal = v.capsule.entryKind === "journal";

              const statusDotClass = isJournal
                ? "bg-[var(--tc-accent)]"
                : isReady
                ? "bg-[var(--tc-ink)]"
                : v.capsule.status === "draft"
                ? "bg-[var(--tc-muted)]/40"
                : "bg-[var(--tc-muted)]";

              const statusLabel = isJournal
                ? "journal"
                : v.capsule.status === "draft"
                ? "draft"
                : v.capsule.status === "opened"
                ? "opened"
                : isReady
                ? "ready to open"
                : "sealed";

              return (
                <Link
                  key={v.capsule.id}
                  href={href}
                  className="py-6 flex items-center justify-between gap-6 group"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--tc-muted)]">
                      <span className="inline-flex items-center gap-1.5 text-[var(--tc-ink)]/85">
                        <span
                          className={cn("w-1.5 h-1.5 rounded-full", statusDotClass)}
                        />
                        {statusLabel}
                      </span>
                      <span>·</span>
                      <span>{v.capsule.category}</span>
                      {v.capsule.isDemo && (
                        <>
                          <span>·</span>
                          <span>sample</span>
                        </>
                      )}
                    </div>

                    <h2 className="font-serif text-2xl sm:text-3xl tracking-tight group-hover:opacity-75 transition-opacity">
                      {v.capsule.title}
                    </h2>

                    {v.capsule.openingMessage && (
                      <p className="text-sm text-[var(--tc-muted)] line-clamp-2">
                        {v.capsule.openingMessage}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--tc-slate)] pt-0.5">
                      <span>
                        {isJournal
                          ? formatShortDate(v.capsule.createdAt)
                          : v.capsule.status === "draft"
                          ? `target ${formatShortDate(v.capsule.unlockAt)}`
                          : `${formatShortDate(v.capsule.unlockAt)} · ${formatRelativeUnlock(
                              v.capsule.unlockAt
                            )}`}
                      </span>
                      {v.contentSummary.photoCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Camera className="w-3 h-3" />
                          {v.contentSummary.photoCount}
                        </span>
                      )}
                      {v.contentSummary.audioCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Mic className="w-3 h-3" />
                          {v.contentSummary.audioCount}
                        </span>
                      )}
                      {v.contentSummary.hasMusic && (
                        <Music2 className="w-3 h-3" />
                      )}
                    </div>
                  </div>

                  {v.coverUrl && (
                    <div className="w-24 h-20 shrink-0 overflow-hidden rounded-lg bg-[var(--tc-elevated)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={v.coverUrl}
                        alt={v.capsule.title}
                        className="w-full h-full object-cover editorial-photo"
                      />
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="space-y-10 pl-6 border-l border-[var(--tc-hairline-strong)]">
            {timelineGroups.map(([year, items]) => (
              <div key={year} className="space-y-5">
                <h2 className="font-serif text-2xl text-[var(--tc-muted)] -ml-9 pl-6 bg-[var(--tc-canvas)]">
                  {year}
                </h2>
                <div className="space-y-5">
                  {items.map((v) => (
                    <Link
                      key={v.capsule.id}
                      href={
                        v.capsule.status === "draft"
                          ? `/compose/${v.capsule.id}`
                          : `/capsules/${v.capsule.id}`
                      }
                      className="block relative group"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -left-[29px] top-2 w-2 h-2 rounded-full bg-[var(--tc-ink)]"
                      />
                      <p className="text-xs text-[var(--tc-muted)]">
                        {formatShortDate(v.capsule.unlockAt)} ·{" "}
                        {v.capsule.entryKind === "journal"
                          ? "journal"
                          : v.capsule.status === "sealed" && v.isUnlockable
                          ? "ready to open"
                          : v.capsule.status}
                      </p>
                      <h3 className="font-serif text-2xl group-hover:opacity-75 transition-opacity">
                        {v.capsule.title}
                      </h3>
                      {v.capsule.openingMessage && (
                        <p className="text-sm text-[var(--tc-muted)]">
                          {v.capsule.openingMessage}
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </EditorialShell>
  );
}
