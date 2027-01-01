import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

const REPO_URL = "https://github.com/aniketojha-dev/MyDocReader";

/** Header shared by the marketing pages (landing, privacy, 404). */
export function SiteHeader() {
  return (
    <header className="sticky top-3 z-40 mx-auto w-[calc(100%-1.5rem)] max-w-[1536px] lg:w-[calc(100%-5rem)]">
      <nav className="glass flex h-14 items-center gap-2 rounded-2xl px-3 sm:px-4" aria-label="Main">
        <Logo />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link
            href="/about"
            className="hidden rounded-lg px-3 py-2 text-[14px] font-medium text-ink hover:text-ink-strong sm:block"
          >
            About
          </Link>
          <Link
            href="/privacy"
            className="hidden rounded-lg px-3 py-2 text-[14px] font-medium text-ink hover:text-ink-strong sm:block"
          >
            Privacy
          </Link>
          <Button asChild size="sm">
            <Link href="/workspace">
              Open workspace <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-[1536px] px-6 py-6 lg:px-10">
      <div className="flex flex-col items-center justify-between gap-2 text-caption text-ink-muted sm:flex-row">
        <p>© {new Date().getFullYear()} MyDocReader · Built by Aniket Ojha</p>
        <div className="flex gap-4">
          <Link href="/about" className="hover:text-ink-strong">
            About
          </Link>
          <Link href="/privacy" className="hover:text-ink-strong">
            Privacy
          </Link>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink-strong">
            Source on GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
