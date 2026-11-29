"use client";

import { useEffect } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import { Button } from "./ui";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [busy, onCancel, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[240] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
    >
      <div
        role="presentation"
        aria-hidden="true"
        onClick={busy ? undefined : onCancel}
        className={`absolute inset-0 bg-[#050506]/80 backdrop-blur-sm ${
          busy ? "cursor-wait" : "cursor-default"
        }`}
      />
      <div className="relative w-full max-w-[440px] overflow-hidden rounded-[14px] border border-white/[0.12] border-t-white/[0.18] bg-[#111113] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_40px_120px_-40px_rgba(0,0,0,0.9)]">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Close"
          className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-[6px] text-[#71717A] transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40 disabled:opacity-35"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>

        <div className="p-6 sm:p-7">
          <span className="grid h-9 w-9 place-items-center rounded-full border border-[#F87171]/25 bg-[#F87171]/10">
            <Trash2 className="h-4 w-4 text-[#FCA5A5]" aria-hidden />
          </span>
          <h2
            id="confirm-dialog-title"
            className="mt-4 text-[22px] font-semibold leading-[1.08] tracking-[-0.04em] text-[#FAFAFA]"
          >
            {title}
          </h2>
          <p
            id="confirm-dialog-description"
            className="mt-2 max-w-[46ch] text-[12.5px] leading-relaxed text-[#A1A1AA]"
          >
            {description}
          </p>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-white/[0.07] bg-[#0D0D0F] px-5 py-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel} disabled={busy} autoFocus>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={busy}>
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            )}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
