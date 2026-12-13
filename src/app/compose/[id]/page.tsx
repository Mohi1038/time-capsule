"use client";

import React, { Suspense, use } from "react";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { CapsuleComposer } from "@/components/compose/capsule-composer";

export default function EditDraftPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <EditorialShell>
      <Suspense
        fallback={
          <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-20 text-sm text-[var(--tc-muted)] tc-lower">
            loading draft...
          </div>
        }
      >
        <CapsuleComposer existingCapsuleId={id} />
      </Suspense>
    </EditorialShell>
  );
}
