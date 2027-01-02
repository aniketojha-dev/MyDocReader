import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-[box-shadow,transform,background-color,color] duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "brand-gradient text-white shadow-[4px_4px_12px_rgba(90,105,125,.35),-4px_-4px_10px_rgba(255,255,255,.8)] hover:brightness-105 active:translate-y-px active:shadow-neu-inset",
        secondary:
          "neu-sm text-ink-strong hover:text-primary-700 active:shadow-neu-inset",
        ghost: "text-ink hover:bg-white/50 hover:text-ink-strong active:bg-white/70",
        danger: "bg-danger-fg text-white shadow-neu-sm hover:brightness-110 active:shadow-neu-inset",
        "danger-ghost": "text-ink-muted hover:bg-danger-bg hover:text-danger-fg",
      },
      size: {
        sm: "h-9 px-3 text-secondary",
        md: "h-10 px-4 text-[14px]",
        lg: "h-12 px-6 text-[15px]",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8 rounded-lg",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : (type ?? "button")}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
