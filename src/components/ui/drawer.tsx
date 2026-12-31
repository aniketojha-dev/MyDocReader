"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

interface DrawerProps {
  open: boolean;
  side: "left" | "right";
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Off-canvas panel for small screens, built on the native modal <dialog>. */
export function Drawer({ open, side, title, onClose, children }: DrawerProps) {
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
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "fixed inset-y-0 m-0 h-dvh max-h-dvh w-[min(22rem,88vw)] max-w-none bg-transparent p-2 backdrop:bg-ink-strong/25 backdrop:backdrop-blur-sm",
        side === "left" ? "left-0 right-auto open:animate-slide-in-left" : "left-auto right-0 open:animate-slide-in-right"
      )}
    >
      <div className="glass flex h-full flex-col rounded-3xl">
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={`Close ${title}`}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        {/* Mounted only while open so desktop and mobile never render duplicate controls. */}
        <div className="min-h-0 flex-1">{open ? children : null}</div>
      </div>
    </dialog>
  );
}
