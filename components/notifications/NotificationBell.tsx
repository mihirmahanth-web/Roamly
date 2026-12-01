"use client";

import { useMemo, useState } from "react";
import { Bell, AlertTriangle, CloudRain, CheckCircle2 } from "lucide-react";
import type { Trip } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { Tooltip } from "@/components/ui/Tooltip";

interface AlertItem {
  id: string;
  level: "warn" | "info";
  text: string;
}

export default function NotificationBell({ trip }: { trip: Trip }) {
  const [open, setOpen] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);

  const alerts = useMemo<AlertItem[]>(() => {
    const list: AlertItem[] = [];
    for (const day of trip.days || []) {
      const conflicts = day.activities.filter((a) => a.hasConflict);
      if (conflicts.length > 0) {
        list.push({
          id: `conf-${day.id}`,
          level: "warn",
          text: `Day ${day.dayNumber}: ${conflicts.length} schedule or opening-hour conflict(s) flagged.`,
        });
      }
      if (trip.preferences?.maxDailySpend) {
        const daySpend = day.activities.reduce(
          (s, a) => s + (a.actualCost ?? a.cost ?? 0) * (trip.numTravelers || 1),
          0,
        );
        if (daySpend > trip.preferences.maxDailySpend) {
          list.push({
            id: `bud-${day.id}`,
            level: "warn",
            text: `Day ${day.dayNumber} spend (${formatCurrency(daySpend, trip.currency)}) exceeds your daily cap.`,
          });
        }
      }
    }

    if (trip.costBreakdown && trip.costBreakdown.total > trip.budget) {
      list.push({
        id: "total-budget",
        level: "warn",
        text: `Estimated total (${formatCurrency(trip.costBreakdown.total, trip.currency)}) exceeds your ${formatCurrency(trip.budget, trip.currency)} budget.`,
      });
    }

    const daysUntil = Math.ceil(
      (new Date(trip.startDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
    );
    if (daysUntil >= 0 && daysUntil <= 14) {
      list.push({
        id: "upcoming",
        level: "info",
        text: `Departure in ${daysUntil} day${daysUntil === 1 ? "" : "s"} — check live weather and save an offline copy.`,
      });
    }

    return list;
  }, [trip]);

  async function enableBrowserAlerts() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setPushEnabled(true);
      new Notification(`Roamly: ${trip.destination}`, {
        body: alerts[0]?.text || "Travel alerts enabled for your trip.",
      });
    }
  }

  return (
    <div className="relative">
      <Tooltip label="Alerts">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Travel notifications"
          className="relative w-9 h-9 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface transition-colors"
        >
          <Bell size={16} />
          {alerts.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-accent text-white text-[10px] font-semibold flex items-center justify-center">
              {alerts.length}
            </span>
          )}
        </button>
      </Tooltip>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-canvas rounded-card shadow-float border border-line z-[1200] overflow-hidden">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between">
            <span className="text-xs font-semibold text-ink">
              Travel alerts ({alerts.length})
            </span>
            {!pushEnabled && (
              <button
                type="button"
                onClick={enableBrowserAlerts}
                className="text-[11px] font-medium text-accent hover:underline"
              >
                Enable push
              </button>
            )}
          </div>
          <div className="max-h-72 overflow-y-auto p-3 space-y-2">
            {alerts.length === 0 ? (
              <div className="py-4 text-center text-xs text-ink-secondary flex flex-col items-center gap-1">
                <CheckCircle2 size={18} className="text-status-live" />
                <span>All clear — no active alerts.</span>
              </div>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.id}
                  className={`p-2.5 rounded-[10px] text-xs flex items-start gap-2 ${
                    a.level === "warn" ? "status-estimated" : "bg-surface border border-line text-ink"
                  }`}
                >
                  {a.level === "warn" ? (
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  ) : (
                    <CloudRain size={14} className="shrink-0 mt-0.5 text-accent" />
                  )}
                  <span>{a.text}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
