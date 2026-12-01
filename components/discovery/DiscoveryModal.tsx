"use client";

import { useEffect, useState } from "react";
import { Star, MapPin, Plus, ExternalLink } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { AccommodationOption, DiscoveryPlace, Trip } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { Card, Badge, StatusBadge } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";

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

export default function DiscoveryModal({
  trip,
  activeDayNumber,
  onAddPlace,
  onClose,
}: Props) {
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
    <Modal
      title={`Explore ${trip.destination}`}
      subtitle={`Add attractions, restaurants, or stays directly to Day ${activeDayNumber}`}
      onClose={onClose}
      maxWidth="max-w-4xl"
    >
      <div className="px-6 py-3 border-b border-line bg-surface flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: "places", label: "Attractions & Dining" },
            { id: "stays", label: "Compare Stays" },
          ]}
          active={tab}
          onChange={setTab}
        />

        {tab === "stays" && (
          <Select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "price" | "rating" | "distance")
            }
            className="min-h-[38px] text-xs"
          >
            <option value="rating">Top rated</option>
            <option value="price">Lowest price</option>
            <option value="distance">Nearest centre</option>
          </Select>
        )}
      </div>

      <div className="p-6">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="p-4 h-36 animate-pulse bg-surface" />
            ))}
          </div>
        ) : tab === "places" ? (
          places.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-sm text-ink-secondary">
                No recommendations found for this destination.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {places.map((p) => (
                <Card key={p.id} className="p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <Badge className="capitalize mb-1.5">
                          {p.category} · {p.subCategory}
                        </Badge>
                        <h3 className="font-semibold text-sm text-ink">{p.name}</h3>
                      </div>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="text-xs text-ink-secondary line-clamp-2 mb-3">
                      {p.description}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-ink-secondary mb-4">
                      <span className="flex items-center gap-1 text-ink font-medium">
                        <Star size={12} className="text-status-estimated" /> {p.rating} (
                        {p.reviewCount})
                      </span>
                      <span>
                        Est. {formatCurrency(p.estimatedCost, p.currency)}
                      </span>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full"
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
                  >
                    <Plus size={13} /> Add to Day {activeDayNumber}
                  </Button>
                </Card>
              ))}
            </div>
          )
        ) : sortedStays.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm text-ink-secondary">
              No accommodation options available for comparison.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {sortedStays.map((s) => (
              <Card key={s.id} className="p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Badge className="capitalize">{s.type}</Badge>
                    <StatusBadge status={s.status} />
                  </div>
                  <h3 className="font-semibold text-sm text-ink mb-1">{s.name}</h3>
                  <div className="text-lg font-semibold text-ink mb-2">
                    {formatCurrency(s.pricePerNight, s.currency)}{" "}
                    <span className="text-xs font-normal text-ink-secondary">/ night</span>
                  </div>
                  <div className="text-xs text-ink-secondary space-y-1 mb-4">
                    <div className="flex items-center gap-1 text-ink font-medium">
                      <Star size={12} className="text-status-estimated" /> {s.rating} / 5
                    </div>
                    <div className="flex items-center gap-1">
                      <MapPin size={12} /> {s.distanceKmFromCenter} km from centre
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full"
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
                  >
                    <Plus size={13} /> Add stay to Day {activeDayNumber}
                  </Button>
                  {s.bookingUrl && (
                    <a
                      href={s.bookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-1 text-xs font-medium text-accent hover:text-accent-hover py-1"
                    >
                      View on provider <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
