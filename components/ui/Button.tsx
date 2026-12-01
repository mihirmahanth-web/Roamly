import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", children, ...props }, ref) => {
    const variants = {
      primary:
        "bg-accent text-white hover:bg-accent-hover border border-transparent",
      secondary:
        "bg-canvas text-ink border border-line hover:bg-surface",
      ghost:
        "bg-transparent text-ink-secondary hover:text-ink hover:bg-surface border border-transparent",
      danger:
        "bg-canvas text-status-conflict border border-[#FECACA] hover:bg-status-conflict-bg",
    };

    const sizes = {
      sm: "h-9 px-3.5 text-xs",
      md: "min-h-[44px] px-5 text-sm",
      lg: "min-h-[48px] px-6 text-sm",
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap",
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";
