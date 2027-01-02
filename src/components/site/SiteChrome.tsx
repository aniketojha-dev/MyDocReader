import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

/** Header shared by the marketing pages (landing, privacy, 404). */
export function SiteHeader() {
  return (
    <header className="sticky top-3 z-40 mx-auto w-[calc(100%-1.5rem)] max-w-[1536px] lg:w-[calc(100%-5rem)]">
      <nav className="glass flex h-14 items-center gap-2 rounded-2xl px-3 sm:px-4" aria-label="Main">
        <Logo compact />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link
            href="/about"
            className="rounded-lg px-2 py-2 text-[14px] font-medium text-ink hover:text-ink-strong sm:px-3"
          >
            About
          </Link>
          <Link
            href="/privacy"
            className="rounded-lg px-2 py-2 text-[14px] font-medium text-ink hover:text-ink-strong sm:px-3"
          >
            Privacy
          </Link>
          <Button asChild size="sm">
            <Link href="/workspace">
              <span className="sm:hidden">Open</span>
              <span className="hidden sm:inline">Open workspace</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-[1536px] px-6 py-6 text-center text-caption text-ink-muted lg:px-10">
      <p>MyDocReader - Built by Aniket Ojha</p>
    </footer>
  );
}
