"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { CapsuleReveal } from "@/components/capsule/capsule-reveal";
import { useAuth } from "@/components/providers/auth-provider";
import type { CapsuleView } from "@/lib/types";

export default function CapsuleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading: authLoading } = useAuth();
  const [view, setView] = useState<CapsuleView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;
    fetch(`/api/capsules/${id}`, { cache: "no-store" })
      .then(async (r) => {
        const d = (await r.json()) as { capsule?: CapsuleView; error?: string };
        if (cancelled) return;
        if (!r.ok || !d.capsule) {
          setError((d.error ?? "capsule not found.").toLowerCase());
        } else {
          setView(d.capsule);
        }
      })
      .catch(() => {
        if (!cancelled) setError("could not reach archive.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, user, authLoading]);

  const showLoading = authLoading || (Boolean(user) && loading);

  return (
    <EditorialShell>
      {showLoading ? (
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 text-sm text-[var(--tc-muted)] tc-lower">
          loading...
        </div>
      ) : !user ? (
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 space-y-4 tc-lower">
          <h1 className="font-serif text-3xl">this capsule is private.</h1>
          <p className="text-sm text-[var(--tc-muted)]">
            sign in to open capsules in your world.
          </p>
          <Link
            href={`/auth?next=/capsules/${id}`}
            className="inline-block px-5 py-2 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
          >
            sign in
          </Link>
        </div>
      ) : error || !view ? (
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 space-y-4 tc-lower">
          <h1 className="font-serif text-3xl">{error ?? "not found"}</h1>
          <Link
            href="/capsules"
            className="text-sm text-[var(--tc-muted)] hover:text-[var(--tc-ink)] underline underline-offset-4"
          >
            back to capsules
          </Link>
        </div>
      ) : (
        <CapsuleReveal initialView={view} currentUserId={user.id} />
      )}
    </EditorialShell>
  );
}
