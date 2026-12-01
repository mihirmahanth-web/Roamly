"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plane,
  Train,
  Bus,
  ExternalLink,
  ArrowRight,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import type { Trip } from "@/types";
import type { TransportOption } from "@/app/api/transport/compare/route";
import { Modal } from "@/components/ui/Modal";
import { Card, Badge, StatusBadge } from "@/components/ui/Card";
import { Select } from "@/components/ui/Input";

interface Props {
  trip: Trip;
  onClose: () => void;
}

export default function TransportComparisonModal({ trip, onClose }: Props) {
  const [options, setOptions] = useState<TransportOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Filters
  const [directOnly, setDirectOnly] = useState(false);
  const [includeNearby, setIncludeNearby] = useState(true);
  const [enabledModes, setEnabledModes] = useState<Record<string, boolean>>({
    flight: true,
    train: true,
    bus: true,
  });
  const [earliestDep, setEarliestDep] = useState("00:00");
  const [latestArr, setLatestArr] = useState("23:59");
  const [sortBy, setSortBy] = useState<"price" | "duration" | "departure">("price");
  const [expandedMode, setExpandedMode] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams({
      origin: trip.origin,
      destination: trip.destination,
      currency: trip.currency,
      oLat: String(trip.originLat || 0),
      oLng: String(trip.originLng || 0),
      dLat: String(trip.destLat || 0),
      dLng: String(trip.destLng || 0),
    });

    fetch(`/api/transport/compare?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setOptions(d.options || []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [trip]);

  function modeIcon(mode: TransportOption["mode"]) {
    if (mode === "flight") return <Plane size={18} />;
    if (mode === "train") return <Train size={18} />;
    return <Bus size={18} />;
  }

  function toggleMode(mode: string) {
    setEnabledModes((prev) => ({ ...prev, [mode]: !prev[mode] }));
  }

  const minPriceByMode = useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of options) {
      if (map[o.mode] == null || o.estimatedPrice < map[o.mode]) {
        map[o.mode] = o.estimatedPrice;
      }
    }
    return map;
  }, [options]);

  const filtered = useMemo(() => {
    return options
      .filter((o) => enabledModes[o.mode])
      .filter((o) => !directOnly || o.mode !== "bus")
      .filter((o) => o.departureExample >= earliestDep && o.arrivalExample <= latestArr)
      .sort((a, b) => {
        if (sortBy === "duration") return a.durationMins - b.durationMins;
        if (sortBy === "departure") return a.departureExample.localeCompare(b.departureExample);
        return a.estimatedPrice - b.estimatedPrice;
      });
  }, [options, enabledModes, directOnly, earliestDep, latestArr, sortBy]);

  const filterPanel = (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold text-ink mb-2.5">Connections</p>
        <div className="space-y-2 text-xs text-ink">
          <label className="flex items-center gap-2 cursor-pointer min-h-[32px]">
            <input
              type="checkbox"
              checked={directOnly}
              onChange={(e) => setDirectOnly(e.target.checked)}
              className="rounded border-line text-accent focus:ring-accent"
            />
            <span>Direct trips only</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer min-h-[32px]">
            <input
              type="checkbox"
              checked={includeNearby}
              onChange={(e) => setIncludeNearby(e.target.checked)}
              className="rounded border-line text-accent focus:ring-accent"
            />
            <span>Include nearby locations</span>
          </label>
        </div>
      </div>

      <div className="pt-4 border-t border-line">
        <p className="text-xs font-semibold text-ink mb-2.5">Modes</p>
        <div className="space-y-2 text-xs">
          {(
            [
              { id: "flight", label: "Flight" },
              { id: "train", label: "Train" },
              { id: "bus", label: "Bus / Coach" },
            ] as const
          ).map((m) => (
            <label
              key={m.id}
              className="flex items-center justify-between gap-2 cursor-pointer min-h-[32px]"
            >
              <span className="flex items-center gap-2 text-ink">
                <input
                  type="checkbox"
                  checked={enabledModes[m.id]}
                  onChange={() => toggleMode(m.id)}
                  className="rounded border-line text-accent focus:ring-accent"
                />
                {m.label}
              </span>
              {minPriceByMode[m.id] != null && (
                <span className="text-ink-secondary">
                  from {formatCurrency(minPriceByMode[m.id], trip.currency)}
                </span>
              )}
            </label>
          ))}
        </div>
      </div>

      <div className="pt-4 border-t border-line space-y-3">
        <p className="text-xs font-semibold text-ink">Time range</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">
              Earliest dep.
            </label>
            <input
              type="time"
              value={earliestDep}
              onChange={(e) => setEarliestDep(e.target.value)}
              className="w-full h-9 px-2 rounded-[8px] border border-line text-xs bg-canvas"
            />
          </div>
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">
              Latest arr.
            </label>
            <input
              type="time"
              value={latestArr}
              onChange={(e) => setLatestArr(e.target.value)}
              className="w-full h-9 px-2 rounded-[8px] border border-line text-xs bg-canvas"
            />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <Modal
      title="Compare transport"
      subtitle={`${trip.origin} to ${trip.destination} · External provider links only`}
      onClose={onClose}
      maxWidth="max-w-4xl"
    >
      <div className="p-5 sm:p-6">
        {/* Top bar: mobile filter toggle + sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="md:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-line text-xs font-medium text-ink min-h-[40px]"
          >
            <SlidersHorizontal size={14} /> Filters
          </button>

          <p className="text-xs text-ink-secondary hidden md:block">
            {filtered.length} option{filtered.length === 1 ? "" : "s"} shown
          </p>

          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs text-ink-secondary">Sort by</span>
            <Select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "price" | "duration" | "departure")
              }
              className="min-h-[38px] text-xs"
            >
              <option value="price">Lowest price</option>
              <option value="duration">Shortest duration</option>
              <option value="departure">Earliest departure</option>
            </Select>
          </div>
        </div>

        {mobileFiltersOpen && (
          <Card className="md:hidden p-4 mb-5 bg-surface">{filterPanel}</Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6">
          {/* Left filter column */}
          <aside className="hidden md:block border-r border-line pr-5">
            {filterPanel}
          </aside>

          {/* Right result cards */}
          <div className="space-y-3">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="p-4 h-28 animate-pulse bg-surface" />
                ))}
              </div>
            ) : error ? (
              <Card className="p-8 text-center">
                <p className="text-sm font-medium text-ink mb-1">
                  Transport comparison unavailable
                </p>
                <p className="text-xs text-ink-secondary">
                  Could not load route estimates right now.
                </p>
              </Card>
            ) : filtered.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-sm font-medium text-ink mb-1">
                  No transport options match your filters
                </p>
                <p className="text-xs text-ink-secondary">
                  Try widening your time range or enabling more transport modes.
                </p>
              </Card>
            ) : (
              filtered.map((opt) => {
                const isDirect = opt.mode !== "bus";
                const isExpanded = expandedMode === opt.mode;
                return (
                  <Card key={opt.mode} className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-[10px] bg-surface border border-line flex items-center justify-center text-ink shrink-0">
                          {modeIcon(opt.mode)}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-ink">
                              {opt.departureExample}
                            </span>
                            <ArrowRight size={13} className="text-ink-muted" />
                            <span className="text-sm font-semibold text-ink">
                              {opt.arrivalExample}
                            </span>
                            <Badge>{isDirect ? "Direct" : "Connecting"}</Badge>
                            <StatusBadge status={opt.status} lastUpdated={opt.lastUpdated} />
                          </div>
                          <p className="text-xs text-ink-secondary mt-1">
                            {trip.origin} to {trip.destination} · {opt.durationText} ·{" "}
                            {opt.label}
                          </p>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="text-base font-semibold text-ink">
                          {formatCurrency(opt.estimatedPrice, opt.currency)}
                        </div>
                        {opt.bookingUrl && (
                          <a
                            href={opt.bookingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-accent-hover px-3 py-1.5 rounded-full border border-line hover:border-accent/40 transition-colors"
                          >
                            View on provider <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-line flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setExpandedMode(isExpanded ? null : opt.mode)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-ink"
                      >
                        Details
                        <ChevronDown
                          size={13}
                          className={cn("transition-transform", isExpanded && "rotate-180")}
                        />
                      </button>
                      <span className="text-[11px] text-ink-muted">
                        Source: {opt.source}
                      </span>
                    </div>

                    {isExpanded && (
                      <div className="mt-2 pt-2 border-t border-line text-xs text-ink-secondary space-y-1">
                        <p>
                          Provider link: {opt.bookingPlatform}. Roamly does not process bookings or payments.
                        </p>
                        <p>
                          Schedule times and prices are distance-based estimates until connected to live carrier feeds.
                        </p>
                      </div>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
