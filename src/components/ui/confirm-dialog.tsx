"use client";

import { useEffect, useRef } from "react";
import { Button } from "./button";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation built on the native <dialog> element, which gives
 * focus trapping, Escape-to-close and a proper modal role for free.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-desc"
      className="glass w-[calc(100%-2rem)] max-w-sm rounded-3xl p-0 text-ink backdrop:bg-ink-strong/25 backdrop:backdrop-blur-sm open:animate-fade-up"
    >
      <div className="p-6">
        <h2 id="confirm-title" className="text-[17px] font-semibold">
          {title}
        </h2>
        <p id="confirm-desc" className="mt-2 text-secondary text-ink-muted">
          {description}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} autoFocus>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
