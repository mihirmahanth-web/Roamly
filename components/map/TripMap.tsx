"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { Trip } from "@/types";
import { getDayColor } from "@/lib/utils";
import { MapPinPlus } from "lucide-react";

interface Props {
  trip: Trip;
  activeDay: number;
  selectedActivityId: string | null;
  focusCoords: { lat: number; lng: number } | null;
  onMarkerClick: (actId: string) => void;
  onAddLocation?: (place: { name: string; address?: string; lat: number; lng: number }) => void;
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

    // Dynamically import leaflet (client-only)
    import("leaflet").then((L) => {
      if (!mapRef.current || mapInstanceRef.current) return;

      // Default center: destination coords or world centre
      const destLat = trip.destLat || 0;
      const destLng = trip.destLng || 0;

      const map = L.map(mapRef.current, {
        center: destLat !== 0 ? [destLat, destLng] : [20, 0],
        zoom: destLat !== 0 ? 13 : 2,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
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

      renderMarkers(L, map, trip, activeDay, selectedActivityId, onMarkerClick);
    });

    return () => {
      if (mapInstanceRef.current) {
        (mapInstanceRef.current as { remove: () => void }).remove();
        mapInstanceRef.current = null;
        initialized.current = false;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update markers when trip/activeDay/selectedActivity changes
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    import("leaflet").then((L) => {
      const map = mapInstanceRef.current as { removeLayer: (l: unknown) => void; fitBounds?: (b: unknown, o: unknown) => void };
      // Remove existing markers and polylines
      markersRef.current.forEach((m) => map.removeLayer(m));
      polylinesRef.current.forEach((p) => map.removeLayer(p));
      markersRef.current = [];
      polylinesRef.current = [];

      renderMarkers(L, map as unknown as import("leaflet").Map, trip, activeDay, selectedActivityId, onMarkerClick);
    });
  }, [trip, activeDay, selectedActivityId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pan to focused coords
  useEffect(() => {
    if (!mapInstanceRef.current || !focusCoords) return;
    const map = mapInstanceRef.current as { setView: (c: [number, number], z: number, o: unknown) => void };
    map.setView([focusCoords.lat, focusCoords.lng], 15, { animate: true });
  }, [focusCoords]);

  function renderMarkers(
    L: typeof import("leaflet"),
    map: import("leaflet").Map,
    trip: Trip,
    activeDay: number,
    selectedActivityId: string | null,
    onMarkerClick: (id: string) => void,
  ) {
    const days = trip.days || [];
    const bounds: [number, number][] = [];

    days.forEach((day, dIdx) => {
      const isActiveDay = dIdx === activeDay;
      const dayColor = getDayColor(dIdx);
      const activityCoords: [number, number][] = [];

      day.activities.forEach((act, aIdx) => {
        if (!act.lat || !act.lng) return;

        const isSelected = act.id === selectedActivityId;
        const opacity = isActiveDay ? 1 : 0.4;

        // Create custom marker
        const markerHtml = `
          <div style="
            width: ${isSelected ? 36 : 28}px;
            height: ${isSelected ? 36 : 28}px;
            background: ${dayColor};
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            border: 2px solid white;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            opacity: ${opacity};
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s;
          ">
            <span style="transform: rotate(45deg); color: white; font-size: ${isSelected ? 14 : 11}px; font-weight: bold;">
              ${aIdx + 1}
            </span>
          </div>
        `;

        const icon = L.divIcon({
          html: markerHtml,
          className: "custom-marker",
          iconSize: [isSelected ? 36 : 28, isSelected ? 36 : 28],
          iconAnchor: [isSelected ? 18 : 14, isSelected ? 36 : 28],
        });

        const marker = L.marker([act.lat, act.lng], { icon })
          .addTo(map)
          .on("click", () => onMarkerClick(act.id));

        // Popup
        const popupContent = `
          <div style="font-family: Inter, sans-serif; min-width: 180px; max-width: 240px;">
            <div style="font-weight: 600; font-size: 13px; color: #264653; margin-bottom: 4px;">${act.name}</div>
            ${act.startTime ? `<div style="font-size: 11px; color: #264653aa;">${act.startTime}${act.endTime ? ` – ${act.endTime}` : ""}</div>` : ""}
            ${act.cost ? `<div style="font-size: 12px; color: #E8694A; font-weight: 600; margin-top: 4px;">~${act.costCurrency} ${act.cost}</div>` : ""}
            ${act.description ? `<div style="font-size: 11px; color: #264653bb; margin-top: 4px; line-height: 1.4;">${act.description.slice(0, 100)}${act.description.length > 100 ? "…" : ""}</div>` : ""}
          </div>
        `;

        marker.bindPopup(popupContent);
        if (isSelected) marker.openPopup();

        (markersRef as MutableRefObject<unknown[]>).current.push(marker);
        activityCoords.push([act.lat, act.lng]);
        bounds.push([act.lat, act.lng]);
      });

      // Draw route polyline for active day
      if (isActiveDay && activityCoords.length > 1) {
        const polyline = L.polyline(activityCoords, {
          color: dayColor,
          weight: 3,
          opacity: 0.7,
          dashArray: "8, 6",
        }).addTo(map);
        (polylinesRef as MutableRefObject<unknown[]>).current.push(polyline);
      }
    });

    // Fit bounds to all markers
    if (bounds.length > 0) {
      try {
        map.fitBounds(bounds as import("leaflet").LatLngBoundsExpression, { padding: [40, 40], maxZoom: 14 });
      } catch {}
    }
  }

  return (
    <div className="relative w-full h-full">
      <div
        ref={mapRef}
        className={`w-full h-full ${addMode ? "cursor-crosshair" : ""}`}
        style={{ background: "#e8e0d5" }}
      />

      {onAddLocation && (
        <button
          onClick={() => setAddMode((v) => !v)}
          className={`absolute top-4 left-14 z-[1000] flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold shadow-md border transition-colors ${
            addMode
              ? "bg-coral-400 text-white border-coral-500"
              : "bg-white/95 text-ocean-900 border-sand-200 hover:border-coral-300"
          }`}
        >
          <MapPinPlus size={14} />
          {addMode ? "Click anywhere on map…" : "Add from map"}
        </button>
      )}
      
      {/* Map legend */}
      <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm rounded-xl border border-sand-200 p-3 shadow-lg z-[1000]">
        <p className="text-xs font-semibold text-ocean-900 mb-2">Days</p>
        <div className="space-y-1">
          {(trip.days || []).slice(0, 7).map((day, idx) => (
            <div key={day.id} className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: getDayColor(idx) }}
              />
              <span className="text-xs text-ocean-900/70">Day {day.dayNumber}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Attribution overlay */}
      <div className="absolute top-4 right-4 bg-white/80 rounded-lg px-2 py-1 text-xs text-ocean-900/40 z-[1000]">
        © OpenStreetMap
      </div>
    </div>
  );
}


