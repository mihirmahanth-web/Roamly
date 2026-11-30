"use client";

import { useEffect, useState } from "react";
import { X, CloudRain, Sparkles } from "lucide-react";
import type { Day, Trip } from "@/types";
import type { DayWeather } from "@/lib/weather/open-meteo";
import { formatDate, statusColor, statusLabel, cn } from "@/lib/utils";

interface Props {
  trip: Trip;
  onApplyWeatherAdjust: (days: Day[]) => void;
  onClose: () => void;
}

export default function WeatherModal({ trip, onApplyWeatherAdjust, onClose }: Props) {
  const [weather, setWeather] = useState<DayWeather[]>([]);
  const [loading, setLoading] = useState(true);
  const [adjusting, setAdjusting] = useState(false);
  const [changes, setChanges] = useState<string[]>([]);

  useEffect(() => {
    const dates = (trip.days || []).map((d) => d.date).join(",");
    const params = new URLSearchParams({
      lat: String(trip.destLat || 0),
      lng: String(trip.destLng || 0),
      dates,
    });
    fetch(`/api/weather?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setWeather(d.weather || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [trip]);

  async function handleAutoAdjust() {
    setAdjusting(true);
    try {
      const res = await fetch("/api/weather", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(trip),
      });
      const data = await res.json();
      if (res.ok && data.adjustedDays) {
        onApplyWeatherAdjust(data.adjustedDays);
        setChanges(data.changes || []);
      }
    } finally {
      setAdjusting(false);
    }
  }

  const rainyCount = weather.filter((w) => w.isRainy).length;

  return (
    <div className="fixed inset-0 z-[1200] bg-ocean-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-sand-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-sand-100 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-ocean-900">
              Weather & Smart Adjustments
            </h2>
            <p className="text-xs text-ocean-900/50">
              {trip.destination} · Forecast via Open-Meteo
            </p>
          </div>
          <button onClick={onClose} className="text-ocean-900/50 hover:text-ocean-900">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {loading ? (
            <div className="py-10 text-center text-sm text-ocean-900/50">
              Loading weather forecast…
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {weather.map((w, idx) => (
                  <div
                    key={w.date}
                    className={cn(
                      "rounded-xl border p-3.5 flex items-center justify-between",
                      w.isRainy ? "bg-blue-50/60 border-blue-200" : "bg-sand-50 border-sand-200",
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{w.emoji}</span>
                      <div>
                        <p className="text-xs font-bold text-ocean-900">
                          Day {idx + 1} · {formatDate(w.date, "MMM d")}
                        </p>
                        <p className="text-xs text-ocean-900/70">{w.condition}</p>
                        <p className="text-[11px] text-ocean-900/50">
                          {w.tempMinC}°C – {w.tempMaxC}°C · {w.precipitationProb}% rain
                        </p>
                      </div>
                    </div>
                    <span className={cn("text-[10px] px-1.5 py-0.5 rounded", statusColor(w.status))}>
                      {statusLabel(w.status)}
                    </span>
                  </div>
                ))}
              </div>

              {rainyCount > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
                    <CloudRain size={15} />
                    <span>
                      {rainyCount} rainy day{rainyCount > 1 ? "s" : ""} detected. Swap unpinned outdoor
                      stops to indoor alternatives?
                    </span>
                  </div>
                  <button
                    onClick={handleAutoAdjust}
                    disabled={adjusting}
                    className="flex items-center gap-1.5 bg-ocean-900 hover:bg-ocean-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <Sparkles size={13} />
                    {adjusting ? "Adjusting…" : "Adjust itinerary for weather"}
                  </button>
                </div>
              )}

              {changes.length > 0 && (
                <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 space-y-1">
                  <p className="text-xs font-semibold text-teal-800">Weather adjustments applied:</p>
                  {changes.map((c, i) => (
                    <p key={i} className="text-xs text-teal-700">
                      • {c}
                    </p>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
