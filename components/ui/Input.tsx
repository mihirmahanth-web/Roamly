import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-line bg-canvas text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "min-h-[44px] px-3 py-2 rounded-[10px] border border-line bg-canvas text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export const DateField = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    type="date"
    className={cn(
      "w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-line bg-canvas text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors",
      className,
    )}
    {...props}
  />
));
DateField.displayName = "DateField";
