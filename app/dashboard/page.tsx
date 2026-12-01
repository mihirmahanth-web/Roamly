"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Plus,
  MapPin,
  Calendar,
  Users,
  Trash2,
  ArrowUpRight,
  Sparkles,
  Compass,
} from "lucide-react";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { Trip } from "@/types";
import type { LearnedProfile } from "@/lib/personalisation/learner";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card, Badge } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export default function DashboardPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [profile, setProfile] = useState<LearnedProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = sessionStorage.getItem("roamly_current_trip");
    const all: Trip[] = [];

    if (stored) {
      try {
        all.push(JSON.parse(stored) as Trip);
      } catch {}
    }

    fetch("/api/trips")
      .then((r) => r.json())
      .then((d) => {
        const apiTrips = (d.trips || []) as Trip[];
        const ids = new Set(all.map((t) => t.id));
        apiTrips.forEach((t) => {
          if (!ids.has(t.id)) all.push(t);
        });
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
    <div className="min-h-screen bg-surface flex flex-col">
      <Navbar showPreferences={false} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-ink">My trips</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Manage your saved and generated itineraries.
            </p>
          </div>
          <Link href="/trips/new">
            <Button>
              <Plus size={16} /> New trip
            </Button>
          </Link>
        </div>

        {/* Personalised recommendations */}
        {profile && profile.suggestedDestinations.length > 0 && (
          <Card className="p-5 mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-accent" />
                <h2 className="text-sm font-semibold text-ink">Recommended for you</h2>
              </div>
              <span className="text-xs text-ink-secondary">
                Style: {profile.preferredTravelStyle} · Interests:{" "}
                {profile.topInterests.join(", ")}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {profile.suggestedDestinations.map((rec) => (
                <Link
                  key={rec.destination}
                  href={`/trips/new?dest=${encodeURIComponent(rec.destination)}`}
                  className="p-3.5 rounded-[10px] bg-surface hover:bg-accent-soft border border-line hover:border-accent/40 transition-colors"
                >
                  <div className="text-sm font-medium text-ink">{rec.destination}</div>
                  <div className="text-xs text-ink-secondary mt-0.5">{rec.reason}</div>
                </Link>
              ))}
            </div>
          </Card>
        )}

        {/* Skeleton Loaders */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <Card key={n} className="p-5 space-y-4 animate-pulse">
                <div className="h-5 w-2/3 bg-surface rounded" />
                <div className="h-3.5 w-1/2 bg-surface rounded" />
                <div className="h-3.5 w-3/4 bg-surface rounded" />
                <div className="pt-3 border-t border-line flex justify-between">
                  <div className="h-4 w-20 bg-surface rounded" />
                  <div className="h-4 w-16 bg-surface rounded" />
                </div>
              </Card>
            ))}
          </div>
        ) : trips.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-surface border border-line flex items-center justify-center mx-auto mb-4 text-ink-secondary">
              <Compass size={22} />
            </div>
            <h2 className="text-lg font-semibold text-ink mb-1">No trips yet</h2>
            <p className="text-sm text-ink-secondary mb-6">
              Create your first itinerary with dates, budget, and route optimisation.
            </p>
            <Link href="/trips/new">
              <Button>
                <Plus size={16} /> Plan a trip
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {trips.map((trip) => (
              <TripCard key={trip.id} trip={trip} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

function TripCard({ trip, onDelete }: { trip: Trip; onDelete: (id: string) => void }) {
  const costDisplay = trip.costBreakdown
    ? formatCurrency(trip.costBreakdown.total, trip.currency)
    : formatCurrency(trip.budget, trip.currency);

  return (
    <Card className="p-5 flex flex-col justify-between hover:border-ink/30 transition-colors">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-ink truncate">
              {trip.destination}
            </h3>
            <p className="text-xs text-ink-secondary flex items-center gap-1 mt-0.5 truncate">
              <MapPin size={12} className="shrink-0" />
              {trip.origin} to {trip.destination}
            </p>
          </div>
          <Badge className="capitalize shrink-0">{trip.status}</Badge>
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-ink-secondary mb-5">
          <span className="flex items-center gap-1">
            <Calendar size={12} />
            {formatDate(trip.startDate, "MMM d")} – {formatDate(trip.endDate, "MMM d, yyyy")}
          </span>
          <span className="flex items-center gap-1">
            <Users size={12} />
            {trip.numTravelers} traveler{trip.numTravelers > 1 ? "s" : ""}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-3.5 border-t border-line">
        <div>
          <p className="text-[11px] text-ink-muted">Estimated total</p>
          <p className="text-sm font-semibold text-ink">{costDisplay}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onDelete(trip.id)}
            aria-label={`Delete ${trip.destination} trip`}
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full text-ink-muted hover:text-status-conflict hover:bg-status-conflict-bg transition-colors"
          >
            <Trash2 size={15} />
          </button>
          <Link
            href={`/trips/${trip.id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-accent-hover px-3 py-2 rounded-full hover:bg-accent-soft transition-colors"
          >
            Open <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </Card>
  );
}
