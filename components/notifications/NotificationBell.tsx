"use client";

import { useMemo, useState } from "react";
import { Bell, AlertTriangle, CloudRain, CheckCircle2 } from "lucide-react";
import type { Trip } from "@/types";
import { formatCurrency } from "@/lib/utils";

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
          text: `Day ${day.dayNumber}: ${conflicts.length} schedule/hours conflict(s) flagged.`,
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
        text: `Estimated total (${formatCurrency(trip.costBreakdown.total, trip.currency)}) is above your ${formatCurrency(trip.budget, trip.currency)} budget.`,
      });
    }

    const daysUntil = Math.ceil(
      (new Date(trip.startDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
    );
    if (daysUntil >= 0 && daysUntil <= 14) {
      list.push({
        id: "upcoming",
        level: "info",
        text: `Departure in ${daysUntil} day${daysUntil === 1 ? "" : "s"} — check live weather & download offline copy.`,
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
        body: alerts[0]?.text || "Real-time travel alerts enabled for your trip.",
      });
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative flex items-center gap-1 text-xs font-medium text-ocean-900/70 hover:text-ocean-900 p-2 rounded-lg hover:bg-sand-50 transition-colors"
        title="Travel notifications"
      >
        <Bell size={16} />
        {alerts.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-coral-500 text-white text-[10px] font-bold flex items-center justify-center">
            {alerts.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-sand-200 z-[1200] overflow-hidden">
          <div className="px-4 py-3 border-b border-sand-100 flex items-center justify-between">
            <span className="text-xs font-bold text-ocean-900">Travel Alerts ({alerts.length})</span>
            {!pushEnabled && (
              <button
                onClick={enableBrowserAlerts}
                className="text-[11px] font-semibold text-teal-600 hover:underline"
              >
                Enable push
              </button>
            )}
          </div>
          <div className="max-h-72 overflow-y-auto p-3 space-y-2">
            {alerts.length === 0 ? (
              <div className="py-4 text-center text-xs text-ocean-900/50 flex flex-col items-center gap-1">
                <CheckCircle2 size={18} className="text-teal-500" />
                All clear — no active alerts.
              </div>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.id}
                  className={`p-2.5 rounded-xl text-xs flex items-start gap-2 ${
                    a.level === "warn"
                      ? "bg-amber-50 border border-amber-200 text-amber-900"
                      : "bg-blue-50 border border-blue-200 text-blue-900"
                  }`}
                >
                  {a.level === "warn" ? (
                    <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600" />
                  ) : (
                    <CloudRain size={14} className="shrink-0 mt-0.5 text-blue-600" />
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
