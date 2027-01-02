"use client";

import { Toaster as SonnerToaster } from "sonner";

/** The app's single notification surface. */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-center"
      visibleToasts={3}
      toastOptions={{
        duration: 3500,
        classNames: {
          toast:
            "!rounded-2xl !border !border-white/70 !bg-cream-surface/90 !backdrop-blur-xl !shadow-glass !text-secondary !text-ink-strong !font-sans",
          description: "!text-ink-muted",
          success: "[&_[data-icon]]:!text-success-fg",
          error: "[&_[data-icon]]:!text-danger-fg",
        },
      }}
    />
  );
}
