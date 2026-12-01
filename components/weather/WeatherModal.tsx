"use client";

import { useEffect, useState } from "react";
import {
  CloudRain,
  Sparkles,
  Sun,
  Cloud,
  CloudSnow,
  CloudLightning,
} from "lucide-react";
import type { Day, Trip } from "@/types";
import type { DayWeather } from "@/lib/weather/open-meteo";
import { formatDate, cn } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { Card, StatusBadge } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

interface Props {
  trip: Trip;
  onApplyWeatherAdjust: (days: Day[]) => void;
  onClose: () => void;
}

function WeatherIcon({ iconKey }: { iconKey: DayWeather["iconKey"] }) {
  if (iconKey === "sun") return <Sun size={20} className="text-status-estimated" />;
  if (iconKey === "rain") return <CloudRain size={20} className="text-accent" />;
  if (iconKey === "snow") return <CloudSnow size={20} className="text-ink-secondary" />;
  if (iconKey === "storm") return <CloudLightning size={20} className="text-status-conflict" />;
  return <Cloud size={20} className="text-ink-secondary" />;
}

export default function WeatherModal({
  trip,
  onApplyWeatherAdjust,
  onClose,
}: Props) {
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
    <Modal
      title="Weather & adjustments"
      subtitle={`${trip.destination} · Forecast via Open-Meteo`}
      onClose={onClose}
    >
      <div className="p-6 space-y-4">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[1, 2].map((i) => (
              <Card key={i} className="h-20 animate-pulse bg-surface" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {weather.map((w, idx) => (
                <Card
                  key={w.date}
                  className={cn(
                    "p-3.5 flex items-center justify-between gap-3",
                    w.isRainy ? "bg-accent-soft border-accent/30" : "bg-surface",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <WeatherIcon iconKey={w.iconKey} />
                    <div>
                      <p className="text-xs font-semibold text-ink">
                        Day {idx + 1} · {formatDate(w.date, "MMM d")}
                      </p>
                      <p className="text-xs text-ink-secondary">{w.condition}</p>
                      <p className="text-[11px] text-ink-muted">
                        {w.tempMinC}°C – {w.tempMaxC}°C · {w.precipitationProb}% rain
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={w.status} />
                </Card>
              ))}
            </div>

            {rainyCount > 0 && (
              <Card className="p-4 bg-surface space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <CloudRain size={15} className="text-accent shrink-0" />
                  <span>
                    {rainyCount} rainy day{rainyCount > 1 ? "s" : ""} detected. Swap unpinned
                    outdoor stops to indoor alternatives?
                  </span>
                </div>
                <Button type="button" size="sm" onClick={handleAutoAdjust} disabled={adjusting}>
                  <Sparkles size={13} />
                  {adjusting ? "Adjusting..." : "Adjust itinerary for weather"}
                </Button>
              </Card>
            )}

            {changes.length > 0 && (
              <Card className="p-3.5 status-live space-y-1">
                <p className="text-xs font-semibold">Weather adjustments applied:</p>
                {changes.map((c, i) => (
                  <p key={i} className="text-xs">
                    • {c}
                  </p>
                ))}
              </Card>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
