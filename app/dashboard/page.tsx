"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus, MapPin, Calendar, Users, Trash2, ExternalLink, Sparkles } from "lucide-react";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { Trip } from "@/types";
import type { LearnedProfile } from "@/lib/personalisation/learner";

export default function DashboardPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [profile, setProfile] = useState<LearnedProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load trips from sessionStorage (MVP) + API
    const stored = sessionStorage.getItem("roamly_current_trip");
    const all: Trip[] = [];

    if (stored) {
      try {
        all.push(JSON.parse(stored) as Trip);
      } catch {}
    }

    // Also fetch from API
    fetch("/api/trips")
      .then((r) => r.json())
      .then((d) => {
        const apiTrips = (d.trips || []) as Trip[];
        // Merge, deduplicate by id
        const ids = new Set(all.map((t) => t.id));
        apiTrips.forEach((t) => { if (!ids.has(t.id)) all.push(t); });
        setTrips(all);
      })
      .catch(() => setTrips(all))
      .finally(() => setLoading(false));

    fetch("/api/recommendations")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.profile) setProfile(d.profile);
      })
      .catch(() => {});
  }, []);

  function handleDelete(id: string) {
    if (!confirm("Delete this trip?")) return;
    setTrips((prev) => prev.filter((t) => t.id !== id));
    // Also clear sessionStorage if it matches
    const stored = sessionStorage.getItem("roamly_current_trip");
    if (stored) {
      try {
        const t = JSON.parse(stored) as Trip;
        if (t.id === id) sessionStorage.removeItem("roamly_current_trip");
      } catch {}
    }
    fetch(`/api/trips/${id}`, { method: "DELETE" }).catch(() => {});
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sand-50 to-white">
      {/* Header */}
      <header className="bg-white border-b border-sand-200">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl">✈️</span>
            <span className="font-display font-bold text-xl text-ocean-900">Roamly</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/trips/new"
              className="flex items-center gap-2 bg-coral-400 hover:bg-coral-500 text-white font-semibold px-4 py-2 rounded-lg transition-colors text-sm"
            >
              <Plus size={16} /> New trip
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-10">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-ocean-900 mb-1">My trips</h1>
          <p className="text-ocean-900/60 text-sm">Your planned adventures</p>
        </div>

        {profile && profile.suggestedDestinations.length > 0 && (
          <div className="mb-8 bg-white rounded-2xl border border-sand-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-coral-400" />
                <h2 className="font-display font-bold text-ocean-900 text-base">
                  Recommended for you
                </h2>
              </div>
              <span className="text-xs text-ocean-900/50">
                Style: {profile.preferredTravelStyle} · Interests: {profile.topInterests.join(", ")}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {profile.suggestedDestinations.map((rec) => (
                <Link
                  key={rec.destination}
                  href={`/trips/new?dest=${encodeURIComponent(rec.destination)}`}
                  className="p-3 rounded-xl bg-sand-50 hover:bg-coral-50 border border-sand-200 hover:border-coral-300 transition-colors"
                >
                  <div className="text-sm font-semibold text-ocean-900">{rec.destination}</div>
                  <div className="text-xs text-ocean-900/60 mt-0.5">{rec.reason}</div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-center py-16">
            <div className="w-10 h-10 border-4 border-sand-200 border-t-coral-400 rounded-full animate-spin mx-auto mb-4" />
            <p className="text-ocean-900/40 text-sm">Loading trips…</p>
          </div>
        ) : trips.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-6xl mb-4">🗺️</p>
            <h2 className="font-display text-2xl font-bold text-ocean-900 mb-2">No trips yet</h2>
            <p className="text-ocean-900/60 mb-6">Plan your first adventure</p>
            <Link
              href="/trips/new"
              className="inline-flex items-center gap-2 bg-coral-400 hover:bg-coral-500 text-white font-semibold px-6 py-3 rounded-xl transition-colors"
            >
              <Plus size={18} /> Plan a trip
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {trips.map((trip) => (
              <TripCard key={trip.id} trip={trip} onDelete={handleDelete} />
            ))}
            <Link
              href="/trips/new"
              className="border-2 border-dashed border-sand-300 hover:border-coral-300 rounded-2xl flex flex-col items-center justify-center py-12 gap-3 transition-colors group"
            >
              <div className="w-12 h-12 rounded-full bg-sand-100 group-hover:bg-coral-50 flex items-center justify-center transition-colors">
                <Plus size={24} className="text-ocean-900/40 group-hover:text-coral-400" />
              </div>
              <span className="text-sm font-medium text-ocean-900/50 group-hover:text-coral-500 transition-colors">
                Plan a new trip
              </span>
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}

function TripCard({ trip, onDelete }: { trip: Trip; onDelete: (id: string) => void }) {
  const costDisplay = trip.costBreakdown
    ? formatCurrency(trip.costBreakdown.total, trip.currency)
    : formatCurrency(trip.budget, trip.currency);

  return (
    <div className="bg-white rounded-2xl border border-sand-200 hover:shadow-md transition-all duration-200 overflow-hidden group">
      {/* Color header */}
      <div className="h-2 bg-gradient-to-r from-coral-400 to-teal-400" />

      <div className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="font-display font-bold text-ocean-900 text-lg leading-tight mb-0.5">
              {trip.title || `${trip.destination} Trip`}
            </h3>
            <div className="flex items-center gap-1 text-xs text-ocean-900/50">
              <MapPin size={12} className="text-coral-400" />
              {trip.origin} → {trip.destination}
            </div>
          </div>
          <span className="text-2xl">✈️</span>
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-ocean-900/60 mb-4">
          <span className="flex items-center gap-1">
            <Calendar size={12} />
            {formatDate(trip.startDate, "MMM d")} – {formatDate(trip.endDate, "MMM d, yyyy")}
          </span>
          <span className="flex items-center gap-1">
            <Users size={12} />
            {trip.numTravelers} traveller{trip.numTravelers > 1 ? "s" : ""}
          </span>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-sand-100">
          <div>
            <p className="text-xs text-ocean-900/40">Total cost</p>
            <p className="text-sm font-bold text-ocean-900">
              {costDisplay}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onDelete(trip.id)}
              className="text-ocean-900/30 hover:text-red-400 transition-colors p-1.5 rounded-lg hover:bg-red-50"
            >
              <Trash2 size={15} />
            </button>
            <Link
              href={`/trips/${trip.id}`}
              className="flex items-center gap-1 text-sm font-semibold text-coral-500 hover:text-coral-600 transition-colors"
            >
              View <ExternalLink size={13} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
