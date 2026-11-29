"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { CostBreakdown, Day, Trip } from "@/types";
import ItineraryView from "@/components/itinerary/ItineraryView";
import TripMap from "@/components/map/TripMap";
import AssistantPanel from "@/components/chat/AssistantPanel";
import TransportComparisonModal from "@/components/transport/TransportComparisonModal";
import { Share2, Save, ArrowLeft, Train } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";

export default function TripPage() {
  const params = useParams();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeDay, setActiveDay] = useState(0);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [reoptimising, setReoptimising] = useState(false);
  const [showTransport, setShowTransport] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [mapFocusCoords, setMapFocusCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("roamly_current_trip");
    if (stored) {
      try {
        const t = JSON.parse(stored) as Trip;
        if (t.id === params.id) {
          setTrip(t);
          setLoading(false);
          return;
        }
      } catch {}
    }

    fetch(`/api/trips/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.trip) setTrip(d.trip);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, [params.id]);

  async function handleSave() {
    if (!trip) return;
    setSaving(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(trip),
      });
      const data = await res.json();
      if (res.ok && data.trip) {
        setTrip(data.trip);
        sessionStorage.setItem("roamly_current_trip", JSON.stringify(data.trip));
        setShareUrl(`${window.location.origin}/share/${data.trip.shareToken}`);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2500);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleShare() {
    const url = shareUrl || `${window.location.origin}/share/${trip?.shareToken}`;
    navigator.clipboard.writeText(url).catch(() => {});
    alert(`Share link copied!\n${url}`);
  }

  function handleActivitySelect(actId: string | null) {
    setSelectedActivityId(actId);
    if (!actId || !trip) return;
    for (const day of trip.days) {
      const act = day.activities.find((a) => a.id === actId);
      if (act?.lat && act?.lng) {
        setMapFocusCoords({ lat: act.lat, lng: act.lng });
        break;
      }
    }
  }

  function handleMarkerClick(actId: string) {
    setSelectedActivityId(actId);
    const el = document.getElementById(`activity-${actId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function handleTripUpdate(updatedTrip: Trip) {
    setTrip(updatedTrip);
    sessionStorage.setItem("roamly_current_trip", JSON.stringify(updatedTrip));
  }

  async function handleReoptimise(overrideTrip?: Trip) {
    const target = overrideTrip || trip;
    if (!target) return;
    setReoptimising(true);
    try {
      const res = await fetch("/api/trips/reoptimise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(target),
      });
      const data = await res.json();
      if (res.ok && data.days) {
        const next: Trip = {
          ...target,
          days: data.days,
          costBreakdown: data.costBreakdown || target.costBreakdown,
        };
        handleTripUpdate(next);
      }
    } finally {
      setReoptimising(false);
    }
  }

  async function handleAddLocationFromMap(place: {
    name: string;
    address?: string;
    lat: number;
    lng: number;
  }) {
    if (!trip || !trip.days[activeDay]) return;
    const newAct = {
      id: `act-map-${Date.now()}`,
      dayId: trip.days[activeDay].id,
      name: place.name,
      type: "attraction" as const,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
      durationMins: 60,
      cost: 0,
      costCurrency: trip.currency,
      costStatus: "estimated" as const,
      costSource: "Added from map",
      lastUpdated: new Date().toISOString(),
      hasConflict: false,
      isPinned: false,
      sortOrder: trip.days[activeDay].activities.length,
    };

    const updated: Trip = {
      ...trip,
      days: trip.days.map((d, idx) =>
        idx === activeDay ? { ...d, activities: [...d.activities, newAct] } : d,
      ),
    };
    handleTripUpdate(updated);
    await handleReoptimise(updated);
  }

  function handleAssistantUpdate(days: Day[], costBreakdown?: CostBreakdown) {
    if (!trip) return;
    handleTripUpdate({
      ...trip,
      days,
      costBreakdown: costBreakdown || trip.costBreakdown,
    });
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sand-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-sand-200 border-t-coral-400 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-ocean-900/60 font-medium">Loading your trip…</p>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sand-50">
        <div className="text-center">
          <p className="text-2xl mb-4">🗺️</p>
          <p className="text-ocean-900/60 mb-4">Trip not found</p>
          <Link href="/trips/new" className="text-coral-500 hover:underline">
            Plan a new trip
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Top bar */}
      <header className="bg-white border-b border-sand-200 px-4 h-14 flex items-center justify-between shrink-0 z-30">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="text-ocean-900/50 hover:text-ocean-900 transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="font-display font-bold text-ocean-900 text-base leading-tight">
              {trip.title || `${trip.destination} Trip`}
            </h1>
            <p className="text-xs text-ocean-900/50">
              {formatDate(trip.startDate, "MMM d")} – {formatDate(trip.endDate, "MMM d, yyyy")} ·{" "}
              {trip.numTravelers} traveller{trip.numTravelers > 1 ? "s" : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTransport(true)}
            className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-ocean-900/70 hover:text-ocean-900 px-3 py-2 rounded-lg hover:bg-sand-50 transition-colors"
          >
            <Train size={16} /> Transport
          </button>
          <button
            onClick={handleShare}
            className="flex items-center gap-1.5 text-sm font-medium text-ocean-900/70 hover:text-ocean-900 px-3 py-2 rounded-lg hover:bg-sand-50 transition-colors"
          >
            <Share2 size={16} /> Share
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 text-sm font-semibold bg-coral-400 hover:bg-coral-500 text-white px-4 py-2 rounded-lg transition-colors disabled:opacity-60"
          >
            <Save size={16} /> {saving ? "Saving…" : savedNotice ? "Saved ✓" : "Save trip"}
          </button>
        </div>
      </header>

      {/* Main: itinerary (left) + map (right) */}
      <div className="flex flex-1 overflow-hidden">
        <div className="w-full lg:w-[480px] xl:w-[520px] overflow-y-auto shrink-0 bg-white border-r border-sand-100">
          <ItineraryView
            trip={trip}
            activeDay={activeDay}
            selectedActivityId={selectedActivityId}
            onDayChange={setActiveDay}
            onActivitySelect={handleActivitySelect}
            onTripUpdate={handleTripUpdate}
            onReoptimise={() => handleReoptimise()}
            reoptimising={reoptimising}
          />
        </div>

        <div className="hidden lg:flex flex-1 relative">
          <TripMap
            trip={trip}
            activeDay={activeDay}
            selectedActivityId={selectedActivityId}
            focusCoords={mapFocusCoords}
            onMarkerClick={handleMarkerClick}
            onAddLocation={handleAddLocationFromMap}
          />
        </div>
      </div>

      {/* Phase 2: AI Assistant & Transport Mode Comparison */}
      <AssistantPanel trip={trip} onApplyUpdate={handleAssistantUpdate} />
      {showTransport && (
        <TransportComparisonModal trip={trip} onClose={() => setShowTransport(false)} />
      )}
    </div>
  );
}
