import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 text-center">
        <p className="neu-inset rounded-2xl px-4 py-2 text-[28px] font-bold text-primary-600">404</p>
        <h1 className="mt-5 text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-body text-ink-muted">The page you were looking for doesn&apos;t exist or has moved.</p>
        <div className="mt-6 flex gap-3">
          <Button asChild variant="secondary">
            <Link href="/">Go home</Link>
          </Button>
          <Button asChild>
            <Link href="/workspace">Open workspace</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
