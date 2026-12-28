import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-blue-200 bg-blue-50 text-blue-900",
        secondary: "border-slate-300 bg-slate-100 text-slate-900",
        success: "border-emerald-300 bg-emerald-50 text-emerald-950",
        warning: "border-amber-300 bg-amber-50 text-amber-950",
        danger: "border-rose-300 bg-rose-50 text-rose-950",
        info: "border-sky-300 bg-sky-50 text-sky-950",
        outline: "border-slate-300 bg-white text-slate-800",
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
