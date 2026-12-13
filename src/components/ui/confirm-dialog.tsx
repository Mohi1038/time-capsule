"use client";

import React, { useEffect, useId, useRef } from "react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "confirm",
  cancelLabel = "cancel",
  destructive = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  const handleClose = () => {
    const el = dialogRef.current;
    if (el) {
      const val = el.returnValue;
      el.returnValue = "";
      if (val === "confirm") {
        onConfirm();
      }
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="editorial-dialog"
    >
      <div className="p-6 sm:p-7 space-y-5 tc-lower">
        <div className="space-y-2">
          <h1
            id={titleId}
            className="font-serif text-2xl tracking-tight text-[var(--tc-ink)]"
          >
            {title}
          </h1>
          <p
            id={descId}
            className="text-sm leading-relaxed text-[var(--tc-muted)]"
          >
            {description}
          </p>
        </div>

        <form
          method="dialog"
          className="flex items-center justify-end gap-3 pt-3 hairline-t"
        >
          <button
            type="submit"
            value="cancel"
            autoFocus
            className="px-4 py-1.5 text-sm rounded-full text-[var(--tc-muted)] hover:text-[var(--tc-ink)] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            value="confirm"
            className={
              destructive
                ? "px-5 py-1.5 text-sm rounded-full bg-[#9b3b34] text-[#f9f4f2] hover:opacity-90 transition-opacity cursor-pointer"
                : "px-5 py-1.5 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 transition-opacity cursor-pointer"
            }
          >
            {confirmLabel}
          </button>
        </form>
      </div>
    </dialog>
  );
}
