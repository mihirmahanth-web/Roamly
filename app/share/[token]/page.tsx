"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { Trip } from "@/types";
import { formatDate, formatCurrency, getDayColor, activityTypeIcon, statusLabel, statusColor, cn } from "@/lib/utils";
import { MapPin, Calendar, Users, Share2, AlertTriangle } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";

// Load map dynamically (client-only)
const TripMap = dynamic(() => import("@/components/map/TripMap"), { ssr: false });

export default function SharePage() {
  const params = useParams();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeDay, setActiveDay] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // In MVP, check sessionStorage then API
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

    // Fetch from API so unregistered viewers can open shared links anywhere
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
      <div className="min-h-screen flex items-center justify-center bg-sand-50">
        <div className="w-10 h-10 border-4 border-sand-200 border-t-coral-400 rounded-full animate-spin" />
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sand-50 p-4">
        <div className="text-center">
          <p className="text-5xl mb-4">🗺️</p>
          <h1 className="font-display text-2xl font-bold text-ocean-900 mb-2">Trip not found</h1>
          <p className="text-ocean-900/60 text-sm mb-6">
            This link may have expired or the trip was deleted.
          </p>
          <Link
            href="/trips/new"
            className="inline-flex items-center gap-2 bg-coral-400 hover:bg-coral-500 text-white font-semibold px-5 py-2.5 rounded-xl transition-colors text-sm"
          >
            Plan your own trip
          </Link>
        </div>
      </div>
    );
  }

  const days = trip.days || [];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-sand-200 bg-white sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-xl">✈️</span>
            <span className="font-display font-bold text-ocean-900">Roamly</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-xs text-ocean-900/40 bg-sand-100 rounded-full px-2 py-0.5">Read-only</span>
            <button
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 text-sm font-medium text-ocean-900/70 hover:text-ocean-900 px-3 py-1.5 rounded-lg border border-sand-200 hover:border-sand-300 transition-colors"
            >
              <Share2 size={14} />
              {copied ? "Copied!" : "Copy link"}
            </button>
            <Link
              href="/trips/new"
              className="text-sm font-semibold bg-coral-400 hover:bg-coral-500 text-white px-4 py-1.5 rounded-lg transition-colors"
            >
              Plan my trip
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <div className="bg-gradient-to-br from-ocean-900 to-teal-600 text-white py-10 px-4">
        <div className="max-w-6xl mx-auto">
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3">
            {trip.title || `${trip.destination} Trip`}
          </h1>
          <div className="flex flex-wrap gap-4 text-sm text-white/70">
            <span className="flex items-center gap-1.5">
              <MapPin size={15} />
              {trip.origin} → {trip.destination}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar size={15} />
              {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
            </span>
            <span className="flex items-center gap-1.5">
              <Users size={15} />
              {trip.numTravelers} traveller{trip.numTravelers > 1 ? "s" : ""}
            </span>
          </div>
          {trip.costBreakdown && (
            <div className="mt-4 inline-flex items-center gap-2 bg-white/10 rounded-xl px-4 py-2">
              <span className="text-sm text-white/70">Estimated total:</span>
              <span className="font-bold text-white">{formatCurrency(trip.costBreakdown.total, trip.currency)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Itinerary */}
          <div className="flex-1 order-2 lg:order-1">
            {/* Day tabs */}
            <div className="flex flex-wrap gap-2 mb-6">
              {days.map((day, idx) => (
                <button
                  key={day.id}
                  onClick={() => setActiveDay(idx)}
                  className={cn(
                    "px-4 py-2 rounded-full text-sm font-semibold transition-all",
                    activeDay === idx ? "text-white" : "bg-sand-100 text-ocean-900/60 hover:bg-sand-200",
                  )}
                  style={activeDay === idx ? { backgroundColor: getDayColor(idx) } : {}}
                >
                  Day {day.dayNumber} · {formatDate(day.date, "MMM d")}
                </button>
              ))}
            </div>

            {/* Activities */}
            {days[activeDay] && (
              <div className="space-y-3">
                {days[activeDay].activities.map((act, idx) => (
                  <div key={act.id} className="bg-white rounded-xl border border-sand-200 p-4 shadow-sm">
                    <div className="flex items-start gap-3">
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                        style={{ backgroundColor: getDayColor(activeDay) }}
                      >
                        {idx + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-ocean-900 text-sm">
                            {activityTypeIcon(act.type)} {act.name}
                          </h3>
                          {act.cost !== undefined && act.cost > 0 && (
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-sm font-bold text-ocean-900">
                                {formatCurrency(act.cost, act.costCurrency)}
                              </span>
                              <span className={cn("text-xs px-1.5 py-0.5 rounded", statusColor(act.costStatus))}>
                                {statusLabel(act.costStatus)}
                              </span>
                            </div>
                          )}
                        </div>
                        {act.startTime && (
                          <p className="text-xs text-ocean-900/50 mt-0.5">
                            {act.startTime}{act.endTime ? ` – ${act.endTime}` : ""}
                            {act.durationMins ? ` · ${act.durationMins}min` : ""}
                          </p>
                        )}
                        {act.description && (
                          <p className="text-xs text-ocean-900/70 mt-1.5 leading-relaxed">{act.description}</p>
                        )}
                        {act.address && (
                          <p className="text-xs text-ocean-900/40 mt-1">📍 {act.address}</p>
                        )}
                        {act.hasConflict && (
                          <div className="mt-1.5 flex items-center gap-1 text-xs text-red-600">
                            <AlertTriangle size={12} />
                            {act.conflictMessage}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Map */}
          <div className="lg:w-96 xl:w-[460px] h-[400px] lg:h-auto lg:sticky lg:top-20 order-1 lg:order-2 rounded-2xl overflow-hidden border border-sand-200 shadow-sm">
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
