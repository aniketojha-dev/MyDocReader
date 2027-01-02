import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Single status badge style used everywhere in the app. */
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-caption font-medium",
  {
    variants: {
      tone: {
        neutral: "border-cream-line bg-cream-muted text-ink-muted",
        info: "border-primary-200 bg-primary-100 text-primary-700",
        success: "border-success-line bg-success-bg text-success-fg",
        danger: "border-danger-line bg-danger-bg text-danger-fg",
        accent: "border-accent-200 bg-accent-100 text-accent-700",
      },
    },
    defaultVariants: { tone: "neutral" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
