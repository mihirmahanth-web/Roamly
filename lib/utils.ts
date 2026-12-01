import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, differenceInDays, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date, fmt = "MMM d, yyyy"): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, fmt);
}

export function formatShortDate(date: string | Date): string {
  return formatDate(date, "EEE, MMM d");
}

export function countDays(start: string, end: string): number {
  return differenceInDays(parseISO(end), parseISO(start)) + 1;
}

export function formatCurrency(
  amount: number,
  currency = "USD",
  locale = "en-US",
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function statusColor(status: string) {
  switch (status) {
    case "live":
      return "status-live";
    case "estimated":
      return "status-estimated";
    case "unavailable":
      return "status-unavailable";
    default:
      return "status-estimated";
  }
}

export function statusLabel(status: string) {
  switch (status) {
    case "live":
      return "Live";
    case "estimated":
      return "Estimated";
    case "unavailable":
      return "Unavailable";
    default:
      return "Estimated";
  }
}

export function activityTypeLabel(type: string): string {
  const map: Record<string, string> = {
    attraction: "Activity",
    restaurant: "Food",
    hotel: "Stay",
    transport: "Transit",
    other: "Stop",
  };
  return map[type] || "Stop";
}

export function activityTypeColor(type: string): string {
  const map: Record<string, string> = {
    attraction: "#1F4EF5",
    restaurant: "#0D9488",
    hotel: "#111114",
    transport: "#D97706",
    other: "#5B5B66",
  };
  return map[type] || "#1F4EF5";
}

export const DAY_COLORS = [
  "#1F4EF5",
  "#0D9488",
  "#D97706",
  "#6366F1",
  "#DB2777",
  "#059669",
  "#475569",
  "#2563EB",
];

export function getDayColor(dayIndex: number): string {
  return DAY_COLORS[dayIndex % DAY_COLORS.length];
}
