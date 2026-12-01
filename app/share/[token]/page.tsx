"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { Trip } from "@/types";
import {
  formatDate,
  formatCurrency,
  getDayColor,
  activityTypeLabel,
  cn,
} from "@/lib/utils";
import { MapPin, Calendar, Users, Share2, AlertTriangle, Compass } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Card, Badge, StatusBadge } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

const TripMap = dynamic(() => import("@/components/map/TripMap"), { ssr: false });

export default function SharePage() {
  const params = useParams();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeDay, setActiveDay] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const stored = sessionStorage.getItem("roamly_current_trip");
    if (stored) {
      try {
        const t = JSON.parse(stored) as Trip;
        if (t.shareToken === params.token) {
          setTrip(t);
          setLoading(false);
          return;
        }
      } catch {}
    }

    fetch(`/api/share/${params.token}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.trip) setTrip(data.trip);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.token]);

  function handleCopyLink() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="w-8 h-8 border-2 border-line border-t-accent rounded-full animate-spin" />
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface p-4">
        <Card className="p-8 text-center max-w-md">
          <h1 className="text-xl font-semibold text-ink mb-2">Trip not found</h1>
          <p className="text-sm text-ink-secondary mb-6">
            This link may have expired or been rotated by the trip owner.
          </p>
          <Link href="/trips/new">
            <Button>Plan your own trip</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const days = trip.days || [];

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-line bg-canvas sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 font-semibold text-ink">
            <span className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center">
              <Compass size={16} />
            </span>
            <span>Roamly</span>
          </Link>
          <div className="flex items-center gap-2">
            <Badge>Read-only</Badge>
            <Button variant="secondary" size="sm" onClick={handleCopyLink}>
              <Share2 size={14} />
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Link href="/trips/new">
              <Button size="sm">Plan my trip</Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="bg-canvas border-b border-line py-8 px-4">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink mb-2">
            {trip.title || `${trip.destination} Trip`}
          </h1>
          <div className="flex flex-wrap gap-4 text-xs text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <MapPin size={14} />
              {trip.origin} to {trip.destination}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar size={14} />
              {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
            </span>
            <span className="flex items-center gap-1.5">
              <Users size={14} />
              {trip.numTravelers} traveler{trip.numTravelers > 1 ? "s" : ""}
            </span>
          </div>
          {trip.costBreakdown && (
            <div className="mt-4 inline-flex items-center gap-2 bg-surface border border-line rounded-full px-4 py-1.5 text-xs">
              <span className="text-ink-secondary">Estimated total:</span>
              <span className="font-semibold text-ink">
                {formatCurrency(trip.costBreakdown.total, trip.currency)}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1 order-2 lg:order-1">
            <div className="flex flex-wrap gap-2 mb-5">
              {days.map((day, idx) => (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => setActiveDay(idx)}
                  className={cn(
                    "px-4 py-2 rounded-full text-xs font-medium transition-colors min-h-[38px]",
                    activeDay === idx
                      ? "text-white"
                      : "bg-canvas border border-line text-ink-secondary hover:text-ink",
                  )}
                  style={activeDay === idx ? { backgroundColor: getDayColor(idx) } : {}}
                >
                  Day {day.dayNumber} · {formatDate(day.date, "MMM d")}
                </button>
              ))}
            </div>

            {days[activeDay] && (
              <div className="space-y-3">
                {days[activeDay].activities.map((act, idx) => (
                  <Card key={act.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold shrink-0"
                        style={{ backgroundColor: getDayColor(activeDay) }}
                      >
                        {idx + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-medium text-ink-muted">
                              {activityTypeLabel(act.type)}
                            </span>
                            <h3 className="font-semibold text-ink text-sm">{act.name}</h3>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {act.cost !== undefined && act.cost > 0 && (
                              <span className="text-sm font-semibold text-ink">
                                {formatCurrency(act.cost, act.costCurrency)}
                              </span>
                            )}
                            <StatusBadge status={act.costStatus} lastUpdated={act.lastUpdated} />
                          </div>
                        </div>
                        {act.startTime && (
                          <p className="text-xs text-ink-secondary mt-0.5">
                            {act.startTime}
                            {act.endTime ? ` – ${act.endTime}` : ""}
                            {act.durationMins ? ` · ${act.durationMins} min` : ""}
                          </p>
                        )}
                        {act.description && (
                          <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
                            {act.description}
                          </p>
                        )}
                        {act.address && (
                          <p className="text-xs text-ink-muted mt-1">{act.address}</p>
                        )}
                        {act.hasConflict && (
                          <div className="mt-2 p-2 rounded-[8px] status-conflict text-xs flex items-center gap-1.5">
                            <AlertTriangle size={12} />
                            {act.conflictMessage}
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div className="lg:w-96 xl:w-[440px] h-[380px] lg:h-[520px] lg:sticky lg:top-20 order-1 lg:order-2 rounded-card overflow-hidden border border-line">
            <TripMap
              trip={trip}
              activeDay={activeDay}
              selectedActivityId={null}
              focusCoords={null}
              onMarkerClick={() => {}}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
