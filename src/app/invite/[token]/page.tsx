"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { PipMascot } from "@/components/mascot/pip-mascot";
import { useAuth } from "@/components/providers/auth-provider";
import { formatLongDate } from "@/lib/utils";

interface InviteMeta {
  id: string;
  token: string;
  permission: string;
  expiresAt: string;
  expired: boolean;
  capsuleId: string;
  capsuleTitle: string;
  openingMessage: string;
  unlockAt: string;
  visibilityMode: string;
  ownerName: string;
}

export default function InviteLandingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [invite, setInvite] = useState<InviteMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    fetch(`/api/invitations/${token}`, { cache: "no-store" })
      .then(async (r) => {
        const d = (await r.json()) as {
          invitation?: InviteMeta;
          error?: string;
        };
        if (!r.ok || !d.invitation) {
          setError((d.error ?? "invitation not found.").toLowerCase());
        } else {
          setInvite(d.invitation);
        }
      })
      .catch(() => setError("could not load invitation."));
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    setError(null);
    try {
      const res = await fetch(`/api/invitations/${token}/accept`, {
        method: "POST",
      });
      const d = (await res.json()) as { capsuleId?: string; error?: string };
      if (!res.ok || !d.capsuleId) {
        setError((d.error ?? "could not accept invitation.").toLowerCase());
        return;
      }
      router.push(`/capsules/${d.capsuleId}`);
    } finally {
      setAccepting(false);
    }
  };

  return (
    <EditorialShell>
      <div className="max-w-[580px] mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-8 tc-lower">
        {error && !invite ? (
          <div className="space-y-4">
            <h1 className="font-serif text-3xl">invitation unavailable</h1>
            <p className="text-sm text-[var(--tc-muted)]">{error}</p>
            <Link href="/" className="text-xs underline underline-offset-4">
              back home →
            </Link>
          </div>
        ) : !invite ? (
          <p className="text-sm text-[var(--tc-muted)]">loading invitation...</p>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--tc-muted)]">
                shared capsule invite from {invite.ownerName}
              </span>
              <PipMascot size="sm" state="greeting" showWhisper={false} />
            </div>

            <div className="space-y-2">
              <h1 className="font-serif text-4xl tracking-tight">
                {invite.capsuleTitle}
              </h1>
              <p className="text-xs text-[var(--tc-muted)]">
                opens {formatLongDate(invite.unlockAt)}
              </p>
            </div>

            {invite.openingMessage && (
              <p className="font-serif italic text-lg text-[var(--tc-muted)]">
                “{invite.openingMessage}”
              </p>
            )}

            <p className="text-xs text-[var(--tc-muted)] leading-relaxed py-3 hairline-t hairline-b">
              {invite.visibilityMode === "private_envelopes"
                ? "your story, photos, and voicemails stay inside your own private envelope until the reveal date."
                : "contributors can view each other's shared entries in this capsule."}
            </p>

            {invite.expired ? (
              <p className="text-sm text-[#d9776c]">
                this link expired on {formatLongDate(invite.expiresAt)}.
              </p>
            ) : authLoading ? null : !user ? (
              <Link
                href={`/auth?next=${encodeURIComponent(`/invite/${token}`)}`}
                className="inline-block px-6 py-2.5 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
              >
                sign in or create account to join
              </Link>
            ) : (
              <button
                type="button"
                disabled={accepting}
                onClick={handleAccept}
                className="px-6 py-2.5 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] cursor-pointer"
              >
                {accepting ? "joining..." : "accept & add my envelope"}
              </button>
            )}

            {error && <p className="text-sm text-[#d9776c]">{error}</p>}
          </div>
        )}
      </div>
    </EditorialShell>
  );
}
