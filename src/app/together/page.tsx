"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Link2, UserMinus, Users } from "lucide-react";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { useAuth } from "@/components/providers/auth-provider";
import type { CapsuleView } from "@/lib/types";
import { formatLongDate, formatShortDate } from "@/lib/utils";

interface PendingInvite {
  id: string;
  token: string;
  capsuleTitle: string;
  unlockAt: string | null;
  ownerName: string;
  expiresAt: string;
}

export default function TogetherPage() {
  const { user, loading } = useAuth();
  const [shared, setShared] = useState<CapsuleView[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadTogether = useCallback(async () => {
    if (!user) return;
    const [capRes, invRes] = await Promise.all([
      fetch("/api/capsules?scope=shared", { cache: "no-store" }),
      fetch("/api/invitations", { cache: "no-store" }),
    ]);
    if (capRes.ok) {
      const d = (await capRes.json()) as { capsules: CapsuleView[] };
      setShared(d.capsules ?? []);
    }
    if (invRes.ok) {
      const d = (await invRes.json()) as { invitations: PendingInvite[] };
      setInvites(d.invitations ?? []);
    }
  }, [user]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadTogether();
    }, 0);
    return () => clearTimeout(id);
  }, [loadTogether]);

  const generateLink = async (
    capsuleId: string,
    permission: "contribute_private" | "contribute_shared"
  ) => {
    setBusyId(capsuleId);
    try {
      const res = await fetch(`/api/capsules/${capsuleId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiresInDays: 14, permission }),
      });
      if (res.ok) {
        await loadTogether();
      }
    } finally {
      setBusyId(null);
    }
  };

  const removeParticipant = async (capsuleId: string, contributorId: string) => {
    await fetch(`/api/capsules/${capsuleId}/contributors/${contributorId}`, {
      method: "DELETE",
    });
    await loadTogether();
  };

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
          <h1 className="font-serif text-3xl">together</h1>
          <p className="text-sm text-[var(--tc-muted)]">
            sign in to start shared capsules with a partner, friend, or family.
          </p>
          <Link
            href="/auth?next=/together"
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
      <div className="max-w-[740px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10 tc-lower">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 hairline-b">
          <div className="space-y-1">
            <h1 className="font-serif text-4xl tracking-tight">together</h1>
            <p className="text-xs text-[var(--tc-muted)]">
              each person seals their own private envelope; all of them open together on the reveal day.
            </p>
          </div>
          <Link
            href="/compose?collaborative=1"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] shrink-0"
          >
            <Users className="w-3.5 h-3.5" />
            <span>start shared capsule</span>
          </Link>
        </div>

        {invites.length > 0 && (
          <section className="space-y-3">
            <p className="text-xs text-[var(--tc-muted)]">invitations for you</p>
            <div className="divide-y divide-[var(--tc-hairline)]">
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="py-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-serif text-2xl">{inv.capsuleTitle}</p>
                    <p className="text-xs text-[var(--tc-muted)]">
                      from {inv.ownerName}
                      {inv.unlockAt
                        ? ` · opens ${formatShortDate(inv.unlockAt)}`
                        : ""}
                    </p>
                  </div>
                  <Link
                    href={`/invite/${inv.token}`}
                    className="px-4 py-1.5 text-xs rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
                  >
                    open invite
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          {shared.length === 0 ? (
            <p className="font-serif text-xl text-[var(--tc-muted)]">
              no shared capsules yet. start one with someone you care about.
            </p>
          ) : (
            <div className="divide-y divide-[var(--tc-hairline)]">
              {shared.map((v) => {
                const origin =
                  typeof window !== "undefined" ? window.location.origin : "";
                const activeInvite = v.invitations.find(
                  (i) => !i.revokedAt && Date.parse(i.expiresAt) > Date.now()
                );
                const inviteLink = activeInvite
                  ? `${origin}/invite/${activeInvite.token}`
                  : null;

                return (
                  <div key={v.capsule.id} className="py-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs text-[var(--tc-muted)]">
                          {v.capsule.visibilityMode === "private_envelopes"
                            ? "private envelopes"
                            : "shared open"}
                          {" · "}
                          {formatLongDate(v.capsule.unlockAt)}
                        </p>
                        <Link
                          href={`/capsules/${v.capsule.id}`}
                          className="font-serif text-3xl hover:opacity-75 transition-opacity block"
                        >
                          {v.capsule.title}
                        </Link>
                        {v.capsule.openingMessage && (
                          <p className="text-sm text-[var(--tc-muted)]">
                            {v.capsule.openingMessage}
                          </p>
                        )}
                      </div>

                      <Link
                        href={`/capsules/${v.capsule.id}`}
                        className="px-4 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] shrink-0"
                      >
                        {v.isUnlockable && v.capsule.status === "sealed"
                          ? "open"
                          : "view"}
                      </Link>
                    </div>

                    <div className="flex flex-wrap gap-3 pt-1">
                      {v.contributors.map((c) => (
                        <div
                          key={c.id}
                          className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full hairline text-xs"
                        >
                          <span>{c.displayName}</span>
                          <span className="text-[var(--tc-muted)]">
                            {c.status === "contributed" ? "sealed" : c.status}
                          </span>
                          {v.myRole === "owner" && c.role !== "owner" && (
                            <button
                              type="button"
                              aria-label={`remove ${c.displayName}`}
                              onClick={() =>
                                void removeParticipant(v.capsule.id, c.id)
                              }
                              className="text-[var(--tc-muted)] hover:text-[#d9776c] cursor-pointer"
                            >
                              <UserMinus className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {v.myRole === "owner" && v.capsule.status !== "opened" && (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {inviteLink ? (
                          <div className="flex items-center gap-3 px-3 py-1.5 rounded-full hairline bg-[var(--tc-elevated)] max-w-full">
                            <Link2 className="w-3.5 h-3.5 text-[var(--tc-muted)] shrink-0" />
                            <span className="text-xs text-[var(--tc-muted)] truncate max-w-[240px] sm:max-w-sm">
                              {inviteLink}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(inviteLink);
                                setCopiedId(v.capsule.id);
                                setTimeout(() => setCopiedId(null), 2000);
                              }}
                              className="inline-flex items-center gap-1 text-xs cursor-pointer"
                            >
                              {copiedId === v.capsule.id ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === v.capsule.id}
                            onClick={() =>
                              void generateLink(
                                v.capsule.id,
                                v.capsule.visibilityMode === "shared_open"
                                  ? "contribute_shared"
                                  : "contribute_private"
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-full hairline hover:border-[var(--tc-ink)] cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>
                              {busyId === v.capsule.id
                                ? "creating..."
                                : "create expiring invite link"}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </EditorialShell>
  );
}
