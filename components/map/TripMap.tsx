"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { ActivityType, Trip } from "@/types";
import { cn, getDayColor } from "@/lib/utils";
import { MapPinPlus, Search } from "lucide-react";

type MapCategoryFilter = "all" | "attraction" | "hotel" | "restaurant";

interface Props {
  trip: Trip;
  activeDay: number;
  selectedActivityId: string | null;
  focusCoords: { lat: number; lng: number } | null;
  onMarkerClick: (actId: string) => void;
  onAddLocation?: (place: {
    name: string;
    address?: string;
    lat: number;
    lng: number;
  }) => void;
}

export default function TripMap({
  trip,
  activeDay,
  selectedActivityId,
  focusCoords,
  onMarkerClick,
  onAddLocation,
}: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<unknown>(null);
  const markersRef = useRef<unknown[]>([]);
  const polylinesRef = useRef<unknown[]>([]);
  const initialized = useRef(false);

  const [addMode, setAddMode] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<MapCategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);

  const addModeRef = useRef(false);
  const onAddLocationRef = useRef(onAddLocation);

  useEffect(() => {
    addModeRef.current = addMode;
  }, [addMode]);

  useEffect(() => {
    onAddLocationRef.current = onAddLocation;
  }, [onAddLocation]);

  useEffect(() => {
    if (initialized.current || !mapRef.current) return;
    initialized.current = true;

    import("leaflet").then((L) => {
      if (!mapRef.current || mapInstanceRef.current) return;

      const destLat = trip.destLat || 0;
      const destLng = trip.destLng || 0;

      const map = L.map(mapRef.current, {
        center: destLat !== 0 ? [destLat, destLng] : [20, 0],
        zoom: destLat !== 0 ? 13 : 2,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      mapInstanceRef.current = map;

      map.on("click", async (e: { latlng: { lat: number; lng: number } }) => {
        if (!addModeRef.current || !onAddLocationRef.current) return;
        const { lat, lng } = e.latlng;
        setAddMode(false);
        try {
          const res = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`);
          const data = await res.json();
          const place = data.place;
          onAddLocationRef.current({
            name: place?.name || `Pinned Stop (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
            address: place?.displayName,
            lat,
            lng,
          });
        } catch {
          onAddLocationRef.current({
            name: `Pinned Stop (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
            lat,
            lng,
          });
        }
      });

      renderMarkers(
        L,
        map,
        trip,
        activeDay,
        selectedActivityId,
        categoryFilter,
        onMarkerClick,
      );
    });

    return () => {
      if (mapInstanceRef.current) {
        (mapInstanceRef.current as { remove: () => void }).remove();
        mapInstanceRef.current = null;
        initialized.current = false;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mapInstanceRef.current) return;
    import("leaflet").then((L) => {
      const map = mapInstanceRef.current as { removeLayer: (l: unknown) => void };
      markersRef.current.forEach((m) => map.removeLayer(m));
      polylinesRef.current.forEach((p) => map.removeLayer(p));
      markersRef.current = [];
      polylinesRef.current = [];

      renderMarkers(
        L,
        map as unknown as import("leaflet").Map,
        trip,
        activeDay,
        selectedActivityId,
        categoryFilter,
        onMarkerClick,
      );
    });
  }, [trip, activeDay, selectedActivityId, categoryFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mapInstanceRef.current || !focusCoords) return;
    const map = mapInstanceRef.current as {
      setView: (c: [number, number], z: number, o: unknown) => void;
    };
    map.setView([focusCoords.lat, focusCoords.lng], 15, { animate: true });
  }, [focusCoords]);

  async function handleMapSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim() || !mapInstanceRef.current) return;
    setSearching(true);
    try {
      const q = `${searchQuery.trim()} ${trip.destination}`.trim();
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      const first = data.results?.[0];
      if (first?.lat && first?.lng) {
        const map = mapInstanceRef.current as {
          setView: (c: [number, number], z: number, o: unknown) => void;
        };
        map.setView([first.lat, first.lng], 15, { animate: true });
      }
    } finally {
      setSearching(false);
    }
  }

  function matchesFilter(type: ActivityType, filter: MapCategoryFilter): boolean {
    if (filter === "all") return true;
    return type === filter;
  }

  function renderMarkers(
    L: typeof import("leaflet"),
    map: import("leaflet").Map,
    tripData: Trip,
    currentDayIdx: number,
    selectedId: string | null,
    filter: MapCategoryFilter,
    onSelectMarker: (id: string) => void,
  ) {
    const days = tripData.days || [];
    const bounds: [number, number][] = [];

    days.forEach((day, dIdx) => {
      const isActiveDay = dIdx === currentDayIdx;
      const dayColor = getDayColor(dIdx);
      const activityCoords: [number, number][] = [];

      day.activities.forEach((act, aIdx) => {
        if (!act.lat || !act.lng) return;
        if (!matchesFilter(act.type, filter)) return;

        const isSelected = act.id === selectedId;
        const opacity = isActiveDay ? 1 : 0.45;
        const size = isSelected ? 34 : 26;

        const markerHtml = `
          <div style="
            width: ${size}px;
            height: ${size}px;
            background: ${dayColor};
            border-radius: 9999px;
            border: 2px solid #FFFFFF;
            box-shadow: 0 2px 6px rgba(17,17,20,0.28);
            opacity: ${opacity};
            display: flex;
            align-items: center;
            justify-content: center;
            color: #FFFFFF;
            font-size: ${isSelected ? 13 : 11}px;
            font-weight: 600;
          ">
            ${aIdx + 1}
          </div>
        `;

        const icon = L.divIcon({
          html: markerHtml,
          className: "custom-marker",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([act.lat, act.lng], { icon })
          .addTo(map)
          .on("click", () => onSelectMarker(act.id));

        const popupContent = `
          <div style="font-family: Inter, sans-serif; min-width: 170px; max-width: 230px;">
            <div style="font-weight: 600; font-size: 13px; color: #111114; margin-bottom: 2px;">${act.name}</div>
            ${act.startTime ? `<div style="font-size: 11px; color: #5B5B66;">${act.startTime}${act.endTime ? ` – ${act.endTime}` : ""}</div>` : ""}
            ${act.cost ? `<div style="font-size: 12px; color: #1F4EF5; font-weight: 600; margin-top: 4px;">${act.costCurrency} ${act.cost}</div>` : ""}
          </div>
        `;

        marker.bindPopup(popupContent);
        if (isSelected) marker.openPopup();

        (markersRef as MutableRefObject<unknown[]>).current.push(marker);
        activityCoords.push([act.lat, act.lng]);
        bounds.push([act.lat, act.lng]);
      });

      if (isActiveDay && activityCoords.length > 1) {
        const polyline = L.polyline(activityCoords, {
          color: dayColor,
          weight: 3,
          opacity: 0.75,
          dashArray: "6, 6",
        }).addTo(map);
        (polylinesRef as MutableRefObject<unknown[]>).current.push(polyline);
      }
    });

    if (bounds.length > 0 && !selectedId) {
      try {
        map.fitBounds(bounds as import("leaflet").LatLngBoundsExpression, {
          padding: [40, 40],
          maxZoom: 14,
        });
      } catch {}
    }
  }

  return (
    <div className="relative w-full h-full">
      <div
        ref={mapRef}
        className={cn("w-full h-full bg-surface", addMode && "cursor-crosshair")}
      />

      {/* Overlaid search + category chips */}
      <div className="absolute top-3 left-12 right-3 z-[1000] flex flex-wrap items-center gap-2 pointer-events-none">
        <form
          onSubmit={handleMapSearch}
          className="pointer-events-auto flex items-center bg-canvas border border-line rounded-full shadow-float px-3 h-9 w-full sm:w-56"
        >
          <Search size={13} className="text-ink-muted shrink-0 mr-2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={searching ? "Searching..." : "Search on map"}
            className="w-full text-xs text-ink bg-transparent placeholder:text-ink-muted focus:outline-none"
          />
        </form>

        <div className="pointer-events-auto flex items-center gap-1 bg-canvas/95 border border-line rounded-full p-1 shadow-float">
          {(
            [
              { id: "all", label: "All" },
              { id: "attraction", label: "Activities" },
              { id: "hotel", label: "Stay" },
              { id: "restaurant", label: "Food" },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setCategoryFilter(chip.id)}
              className={cn(
                "px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors",
                categoryFilter === chip.id
                  ? "bg-ink text-white"
                  : "text-ink-secondary hover:text-ink",
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {onAddLocation && (
          <button
            type="button"
            onClick={() => setAddMode((v) => !v)}
            className={cn(
              "pointer-events-auto ml-auto flex items-center gap-1.5 px-3 h-9 rounded-full text-xs font-medium shadow-float border transition-colors",
              addMode
                ? "bg-accent text-white border-accent"
                : "bg-canvas text-ink border-line hover:bg-surface",
            )}
          >
            <MapPinPlus size={14} />
            {addMode ? "Click map to place" : "Add from map"}
          </button>
        )}
      </div>

      {/* Day colour legend */}
      <div className="absolute bottom-4 left-4 bg-canvas/95 rounded-card border border-line px-3 py-2.5 shadow-float z-[1000]">
        <p className="text-[11px] font-semibold text-ink mb-1.5">Days</p>
        <div className="flex flex-wrap gap-2.5">
          {(trip.days || []).slice(0, 7).map((day, idx) => (
            <div key={day.id} className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: getDayColor(idx) }}
              />
              <span className="text-[11px] text-ink-secondary">D{day.dayNumber}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
