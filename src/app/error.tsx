"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="flex min-h-dvh items-center justify-center p-6">
      <div className="glass max-w-md rounded-3xl p-8 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-body text-ink-muted">
          An unexpected error stopped this page. Your documents are still saved in this tab.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="secondary" asChild>
            <Link href="/">Go home</Link>
          </Button>
          <Button onClick={reset}>Try again</Button>
        </div>
      </div>
    </main>
  );
}
