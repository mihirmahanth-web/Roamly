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
      return "🟢 Live";
    case "estimated":
      return "🟡 Est.";
    case "unavailable":
      return "🔴 N/A";
    default:
      return "🟡 Est.";
  }
}

export function activityTypeIcon(type: string): string {
  const map: Record<string, string> = {
    attraction: "🏛️",
    restaurant: "🍽️",
    hotel: "🏨",
    transport: "🚆",
    other: "📍",
  };
  return map[type] || "📍";
}

export function activityTypeColor(type: string): string {
  const map: Record<string, string> = {
    attraction: "#E8694A",
    restaurant: "#2A9D8F",
    hotel: "#264653",
    transport: "#d4a24e",
    other: "#9b8ea8",
  };
  return map[type] || "#E8694A";
}

export const DAY_COLORS = [
  "#E8694A", // coral
  "#2A9D8F", // teal
  "#264653", // ocean
  "#d4a24e", // sand gold
  "#7B68EE", // medium slate blue
  "#FF7F50", // coral (lighter)
  "#20B2AA", // light sea green
  "#6A5ACD", // slate blue
];

export function getDayColor(dayIndex: number): string {
  return DAY_COLORS[dayIndex % DAY_COLORS.length];
}
