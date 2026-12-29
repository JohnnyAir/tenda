import { cn } from "@/lib/utils";
import type { LabelHTMLAttributes } from "react";

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: Reusable label primitive; callers provide htmlFor
    <label
      data-slot="label"
      className={cn("text-[11px] font-medium text-muted-foreground leading-none", className)}
      {...props}
    />
  );
}
