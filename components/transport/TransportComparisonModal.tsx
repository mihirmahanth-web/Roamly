"use client";

import { useEffect, useState } from "react";
import { X, Plane, Train, Bus, ExternalLink, Clock } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { Trip } from "@/types";
import type { TransportOption } from "@/app/api/transport/compare/route";

interface Props {
  trip: Trip;
  onClose: () => void;
}

export default function TransportComparisonModal({ trip, onClose }: Props) {
  const [options, setOptions] = useState<TransportOption[]>([]);
  const [loading, setLoading] = useState(true);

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
      .then((r) => r.json())
      .then((d) => setOptions(d.options || []))
      .catch(() => setOptions([]))
      .finally(() => setLoading(false));
  }, [trip]);

  function modeIcon(mode: TransportOption["mode"]) {
    if (mode === "flight") return <Plane size={20} className="text-coral-500" />;
    if (mode === "train") return <Train size={20} className="text-teal-500" />;
    return <Bus size={20} className="text-sand-500" />;
  }

  return (
    <div className="fixed inset-0 z-[1200] bg-ocean-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-sand-200 w-full max-w-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-sand-100 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-ocean-900">
              Compare Transport Modes
            </h2>
            <p className="text-xs text-ocean-900/50">
              {trip.origin} → {trip.destination} · External booking links only
            </p>
          </div>
          <button onClick={onClose} className="text-ocean-900/50 hover:text-ocean-900">
            <X size={20} />
          </button>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="py-12 text-center text-sm text-ocean-900/50">
              Comparing routes…
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {options.map((opt) => (
                <div
                  key={opt.mode}
                  className="rounded-xl border border-sand-200 p-4 flex flex-col justify-between hover:border-coral-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        {modeIcon(opt.mode)}
                        <span className="font-semibold text-ocean-900">{opt.label}</span>
                      </div>
                      <span className="text-[11px] px-2 py-0.5 rounded status-estimated font-medium">
                        🟡 Est.
                      </span>
                    </div>

                    <div className="text-2xl font-bold text-ocean-900 mb-1">
                      {formatCurrency(opt.estimatedPrice, opt.currency)}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-ocean-900/60 mb-3">
                      <Clock size={12} />
                      <span>{opt.durationText}</span>
                      <span>·</span>
                      <span>
                        {opt.departureExample} → {opt.arrivalExample}
                      </span>
                    </div>
                    <p className="text-[11px] text-ocean-900/40 mb-4">
                      {opt.source} · Updated {new Date(opt.lastUpdated).toLocaleTimeString()}
                    </p>
                  </div>

                  <a
                    href={opt.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-1.5 bg-sand-100 hover:bg-coral-400 hover:text-white text-ocean-900 font-semibold text-xs py-2.5 rounded-lg transition-colors"
                  >
                    Book on {opt.bookingPlatform} <ExternalLink size={12} />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
