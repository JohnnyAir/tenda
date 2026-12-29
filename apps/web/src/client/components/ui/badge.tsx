import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import type { HTMLAttributes } from "react";

const badgeVariants = cva(
  "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium leading-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-primary/15 text-primary",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border border-border text-muted-foreground",
        profit: "bg-[var(--pnl-profit-soft)] text-[var(--pnl-profit)]",
        loss: "bg-[var(--pnl-loss-soft)] text-[var(--pnl-loss)]",
        research: "bg-[var(--cat-research-soft)] text-[var(--cat-research)]",
        trade: "bg-[var(--cat-trade-soft)] text-[var(--cat-trade)]",
        education: "bg-[var(--cat-edu-soft)] text-[var(--cat-edu)]",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { badgeVariants };
