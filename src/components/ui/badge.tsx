import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-teal-200/80 bg-teal-50/90 text-teal-900",
        secondary: "border-stone-200/90 bg-stone-100 text-stone-700",
        success: "border-emerald-200/80 bg-emerald-50/90 text-emerald-900",
        warning: "border-amber-200/90 bg-amber-50/90 text-amber-950",
        danger: "border-rose-200/80 bg-rose-50/90 text-rose-900",
        info: "border-sky-200/80 bg-sky-50/90 text-sky-900",
        outline: "border-border bg-card text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
