"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { CapsuleComposer } from "@/components/compose/capsule-composer";
import { useAuth } from "@/components/providers/auth-provider";

export default function ComposePage() {
  const { user, loading } = useAuth();

  return (
    <EditorialShell>
      {loading ? (
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 text-sm text-[var(--tc-muted)] tc-lower">
          loading...
        </div>
      ) : !user ? (
        <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 space-y-4 tc-lower">
          <h1 className="font-serif text-3xl">sign in to write.</h1>
          <p className="text-sm text-[var(--tc-muted)]">
            create an account or explore the sample world first.
          </p>
          <Link
            href="/auth?next=/compose"
            className="inline-block px-5 py-2 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)]"
          >
            enter
          </Link>
        </div>
      ) : (
        <Suspense
          fallback={
            <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 text-sm text-[var(--tc-muted)] tc-lower">
              loading...
            </div>
          }
        >
          <CapsuleComposer />
        </Suspense>
      )}
    </EditorialShell>
  );
}
