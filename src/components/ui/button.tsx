import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(13,92,78,0.28),inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-primary/92 hover:shadow-[0_4px_12px_rgba(13,92,78,0.28),inset_0_1px_0_rgba(255,255,255,0.2)]",
        destructive:
          "bg-destructive text-destructive-foreground shadow-[0_1px_2px_rgba(194,39,39,0.24)] hover:bg-destructive/92",
        outline:
          "border border-input bg-card text-foreground shadow-[0_1px_2px_rgba(17,22,29,0.04)] hover:border-foreground/25 hover:bg-surface-subtle/80",
        secondary:
          "border border-border/80 bg-secondary text-secondary-foreground hover:bg-accent",
        ghost: "text-foreground hover:bg-accent/80 hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-[42px] px-4 py-2",
        sm: "min-h-[36px] rounded-lg px-3 py-1.5 text-[13px]",
        lg: "min-h-[46px] rounded-xl px-6 text-[15px] font-semibold",
        icon: "h-9 w-9 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
