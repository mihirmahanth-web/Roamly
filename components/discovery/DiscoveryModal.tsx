"use client";

import { useEffect, useState } from "react";
import { X, Star, MapPin, Plus, ExternalLink, BedDouble, Compass } from "lucide-react";
import { formatCurrency, statusColor, statusLabel, cn } from "@/lib/utils";
import type { AccommodationOption, DiscoveryPlace, Trip } from "@/types";

interface Props {
  trip: Trip;
  activeDayNumber: number;
  onAddPlace: (place: {
    name: string;
    type: "attraction" | "restaurant" | "hotel";
    address: string;
    lat: number;
    lng: number;
    cost: number;
    rating: number;
    externalUrl?: string;
    source: string;
  }) => void;
  onClose: () => void;
}

export default function DiscoveryModal({ trip, activeDayNumber, onAddPlace, onClose }: Props) {
  const [tab, setTab] = useState<"places" | "stays">("places");
  const [places, setPlaces] = useState<DiscoveryPlace[]>([]);
  const [stays, setStays] = useState<AccommodationOption[]>([]);
  const [sortBy, setSortBy] = useState<"price" | "rating" | "distance">("rating");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams({
      destination: trip.destination,
      lat: String(trip.destLat || 0),
      lng: String(trip.destLng || 0),
      currency: trip.currency,
    });
    fetch(`/api/discovery?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setPlaces(d.places || []);
        setStays(d.accommodations || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [trip.destination, trip.destLat, trip.destLng, trip.currency]);

  const sortedStays = [...stays].sort((a, b) => {
    if (sortBy === "price") return a.pricePerNight - b.pricePerNight;
    if (sortBy === "distance") return a.distanceKmFromCenter - b.distanceKmFromCenter;
    return b.rating - a.rating;
  });

  return (
    <div className="fixed inset-0 z-[1200] bg-ocean-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-sand-200 w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-sand-100 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-ocean-900">
              Explore {trip.destination}
            </h2>
            <p className="text-xs text-ocean-900/50">
              Discover attractions, dining & compare stays · Adds directly to Day {activeDayNumber}
            </p>
          </div>
          <button onClick={onClose} className="text-ocean-900/50 hover:text-ocean-900">
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 py-2.5 border-b border-sand-100 bg-sand-50 flex items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              onClick={() => setTab("places")}
              className={cn(
                "flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors",
                tab === "places" ? "bg-coral-400 text-white" : "bg-white text-ocean-900/70 border border-sand-200",
              )}
            >
              <Compass size={14} /> Attractions & Dining
            </button>
            <button
              onClick={() => setTab("stays")}
              className={cn(
                "flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors",
                tab === "stays" ? "bg-coral-400 text-white" : "bg-white text-ocean-900/70 border border-sand-200",
              )}
            >
              <BedDouble size={14} /> Compare Stays
            </button>
          </div>

          {tab === "stays" && (
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "price" | "rating" | "distance")}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-sand-200 bg-white"
            >
              <option value="rating">Sort: Top Rated</option>
              <option value="price">Sort: Lowest Price</option>
              <option value="distance">Sort: Nearest Centre</option>
            </select>
          )}
        </div>

        <div className="p-6 overflow-y-auto">
          {loading ? (
            <div className="py-12 text-center text-sm text-ocean-900/50">
              Discovering places in {trip.destination}…
            </div>
          ) : tab === "places" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {places.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-sand-200 p-4 flex flex-col justify-between hover:border-coral-300 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
                          {p.category} · {p.subCategory}
                        </span>
                        <h3 className="font-semibold text-sm text-ocean-900 mt-1">{p.name}</h3>
                      </div>
                      <span className={cn("text-[11px] px-1.5 py-0.5 rounded", statusColor(p.status))}>
                        {statusLabel(p.status)}
                      </span>
                    </div>
                    <p className="text-xs text-ocean-900/60 line-clamp-2 mb-2">{p.description}</p>
                    <div className="flex items-center gap-3 text-xs text-ocean-900/60 mb-3">
                      <span className="flex items-center gap-1 text-amber-600 font-semibold">
                        <Star size={12} fill="currentColor" /> {p.rating} ({p.reviewCount})
                      </span>
                      <span>
                        Est. {formatCurrency(p.estimatedCost, p.currency)}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      onAddPlace({
                        name: p.name,
                        type: p.category,
                        address: p.address,
                        lat: p.lat,
                        lng: p.lng,
                        cost: p.estimatedCost,
                        rating: p.rating,
                        source: p.source,
                      })
                    }
                    className="w-full flex items-center justify-center gap-1.5 bg-sand-100 hover:bg-coral-400 hover:text-white text-ocean-900 font-semibold text-xs py-2 rounded-lg transition-colors"
                  >
                    <Plus size={13} /> Add to Day {activeDayNumber}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {sortedStays.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-sand-200 p-4 flex flex-col justify-between hover:border-coral-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide bg-ocean-900 text-white px-2 py-0.5 rounded-full">
                        {s.type}
                      </span>
                      <span className={cn("text-[11px] px-1.5 py-0.5 rounded", statusColor(s.status))}>
                        {statusLabel(s.status)}
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm text-ocean-900 mb-1">{s.name}</h3>
                    <div className="text-lg font-bold text-coral-500 mb-1">
                      {formatCurrency(s.pricePerNight, s.currency)}{" "}
                      <span className="text-xs font-normal text-ocean-900/50">/ night</span>
                    </div>
                    <div className="text-xs text-ocean-900/60 space-y-1 mb-3">
                      <div className="flex items-center gap-1 text-amber-600 font-semibold">
                        <Star size={12} fill="currentColor" /> {s.rating} / 5
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin size={12} /> {s.distanceKmFromCenter} km from centre
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <button
                      onClick={() =>
                        onAddPlace({
                          name: s.name,
                          type: "hotel",
                          address: s.address,
                          lat: s.lat,
                          lng: s.lng,
                          cost: s.pricePerNight,
                          rating: s.rating,
                          externalUrl: s.bookingUrl,
                          source: s.source,
                        })
                      }
                      className="w-full flex items-center justify-center gap-1.5 bg-sand-100 hover:bg-coral-400 hover:text-white text-ocean-900 font-semibold text-xs py-2 rounded-lg transition-colors"
                    >
                      <Plus size={13} /> Add stay to Day {activeDayNumber}
                    </button>
                    <a
                      href={s.bookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-1 text-[11px] text-ocean-900/60 hover:text-coral-500 py-1"
                    >
                      View on booking site <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
