import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { DataStatus } from "@/types";

export function Card({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "bg-canvas border border-line rounded-card",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-surface text-ink-secondary border border-line",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({
  status,
  lastUpdated,
  className,
}: {
  status: DataStatus | string;
  lastUpdated?: string;
  className?: string;
}) {
  const config: Record<string, { label: string; dot: string; cls: string }> = {
    live: {
      label: "Live",
      dot: "bg-[#15803D]",
      cls: "status-live",
    },
    estimated: {
      label: "Estimated",
      dot: "bg-[#B45309]",
      cls: "status-estimated",
    },
    unavailable: {
      label: "Unavailable",
      dot: "bg-[#5B5B66]",
      cls: "status-unavailable",
    },
  };

  const c = config[status] || config.estimated;
  const formattedTime = lastUpdated
    ? new Date(lastUpdated).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap",
        c.cls,
        className,
      )}
      title={lastUpdated ? `Updated ${new Date(lastUpdated).toLocaleString()}` : undefined}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", c.dot)} />
      <span>{c.label}</span>
      {formattedTime && (
        <span className="opacity-75 font-normal">· {formattedTime}</span>
      )}
    </span>
  );
}
