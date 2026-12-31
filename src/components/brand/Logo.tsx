import Link from "next/link";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** Brand mark: a folded document with a reading spark. */
export function LogoMark({ className }: { className?: string }) {
  // Unique gradient id per instance: duplicate SVG ids break in hidden subtrees.
  const gradientId = `mdr-g-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("h-8 w-8", className)}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6a7a90" />
          <stop offset="1" stopColor="#b88152" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />
      <path d="M11 8h7l5 5v10.5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 10 23.5v-14A1.5 1.5 0 0 1 11.5 8Z" fill="#faf7f3" />
      <path d="M18 8v4a1 1 0 0 0 1 1h4" fill="#e2e6ec" />
      <path d="M13 16.5h6M13 19.5h4" stroke="#6a7a90" strokeWidth="1.6" strokeLinecap="round" />
      <path d="m23.5 18 .7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7Z" fill="#b88152" stroke="#faf7f3" strokeWidth=".8" />
    </svg>
  );
}

export function Logo({
  href = "/",
  className,
  compact = false,
}: {
  href?: string;
  className?: string;
  /** Hide the wordmark on small screens. */
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn("flex items-center gap-2.5 rounded-xl", className)}
      aria-label="MyDocReader home"
    >
      <LogoMark />
      <span className={cn("text-[17px] font-semibold tracking-tight text-ink-strong", compact && "hidden sm:inline")}>
        MyDoc<span className="text-accent-600">Reader</span>
      </span>
    </Link>
  );
}
