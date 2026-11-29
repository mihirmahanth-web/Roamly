"use client";

import { useState, useRef, useEffect } from "react";
import { MapPin, Search } from "lucide-react";
import type { GeocodedPlace } from "@/lib/geocoding/nominatim";

interface Props {
  value: string;
  onChange: (val: string) => void;
  onSelect: (place: GeocodedPlace) => void;
  placeholder?: string;
}

export default function LocationAutocomplete({ value, onChange, onSelect, placeholder }: Props) {
  const [results, setResults] = useState<GeocodedPlace[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function handleChange(val: string) {
    onChange(val);
    if (timer.current) clearTimeout(timer.current);
    if (val.length < 2) { setResults([]); setOpen(false); return; }

    setLoading(true);
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(val)}`);
        const data = await res.json();
        setResults(data.results || []);
        setOpen(true);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
  }

  function handleSelect(place: GeocodedPlace) {
    onSelect(place);
    onChange(place.name);
    setOpen(false);
    setResults([]);
  }

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ocean-900/40" />
        <input
          type="text"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={placeholder || "Search locations…"}
          className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-sand-200 text-sm text-ocean-900 placeholder-ocean-900/30 focus:outline-none focus:ring-2 focus:ring-coral-300 focus:border-coral-400"
        />
        {loading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-coral-300 border-t-coral-500 rounded-full animate-spin" />
          </div>
        )}
      </div>

      {open && results.length > 0 && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-sand-200 rounded-xl shadow-lg overflow-hidden">
          {results.map((r, i) => (
            <button
              key={i}
              onMouseDown={() => handleSelect(r)}
              className="w-full flex items-start gap-3 px-4 py-3 hover:bg-sand-50 transition-colors text-left"
            >
              <MapPin size={15} className="text-coral-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-medium text-ocean-900">{r.name}</div>
                <div className="text-xs text-ocean-900/50 truncate max-w-sm">{r.displayName}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
