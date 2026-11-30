"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  CURRENCIES,
  type ActivityVoteSummary,
  type CollaboratorRole,
  type CostBreakdown,
  type Day,
  type Trip,
} from "@/types";
import ItineraryView from "@/components/itinerary/ItineraryView";
import TripMap from "@/components/map/TripMap";
import AssistantPanel from "@/components/chat/AssistantPanel";
import TransportComparisonModal from "@/components/transport/TransportComparisonModal";
import CollaborationModal from "@/components/collab/CollaborationModal";
import ExpenseSplitModal from "@/components/collab/ExpenseSplitModal";
import DiscoveryModal from "@/components/discovery/DiscoveryModal";
import WeatherModal from "@/components/weather/WeatherModal";
import NotificationBell from "@/components/notifications/NotificationBell";
import {
  Share2,
  Save,
  ArrowLeft,
  Train,
  Users,
  Receipt,
  Compass,
  CloudSun,
  Download,
} from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import { buildOfflineHtml } from "@/lib/offline/export";
import { LOCALES, TRANSLATIONS, type LocaleCode } from "@/lib/i18n/translations";

export default function TripPage() {
  const params = useParams();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [role, setRole] = useState<CollaboratorRole>("owner");
  const [votes, setVotes] = useState<Record<string, ActivityVoteSummary>>({});
  const [loading, setLoading] = useState(true);
  const [activeDay, setActiveDay] = useState(0);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [conflictNotice, setConflictNotice] = useState("");
  const [reoptimising, setReoptimising] = useState(false);
  const [showTransport, setShowTransport] = useState(false);
  const [showCollab, setShowCollab] = useState(false);
  const [showExpenses, setShowExpenses] = useState(false);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const [showWeather, setShowWeather] = useState(false);
  const [locale, setLocale] = useState<LocaleCode>("en");
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [mapFocusCoords, setMapFocusCoords] = useState<{ lat: number; lng: number } | null>(null);

  const t = TRANSLATIONS[locale];

  useEffect(() => {
    const stored = sessionStorage.getItem("roamly_current_trip");
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Trip;
        if (parsed.id === params.id) {
          setTrip(parsed);
          setLoading(false);
        }
      } catch {}
    }

    // Offline localStorage fallback
    const offlineCached = localStorage.getItem(`roamly_offline_${params.id}`);
    if (!stored && offlineCached) {
      try {
        setTrip(JSON.parse(offlineCached) as Trip);
        setLoading(false);
      } catch {}
    }

    fetch(`/api/trips/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.trip) {
          setTrip(d.trip);
          localStorage.setItem(`roamly_offline_${d.trip.id}`, JSON.stringify(d.trip));
          if (d.role) setRole(d.role);
        }
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });

    fetch(`/api/trips/${params.id}/votes`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.votes) setVotes(d.votes);
      })
      .catch(() => {});

    fetch("/api/exchange-rates")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.rates) setRates(d.rates);
      })
      .catch(() => {});
  }, [params.id]);

  async function handleSave() {
    if (!trip) return;
    setSaving(true);
    setConflictNotice("");
    try {
      const isPersisted = !trip.id.startsWith("trip-");
      const url = isPersisted ? `/api/trips/${trip.id}` : "/api/trips";
      const method = isPersisted ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isPersisted ? { ...trip, expectedVersion: trip.version } : trip,
        ),
      });

      if (res.status === 409) {
        const err = await res.json();
        setConflictNotice(
          err.error || "Another collaborator updated this trip. Reloading latest version…",
        );
        const latest = await fetch(`/api/trips/${trip.id}`).then((r) => r.json());
        if (latest?.trip) {
          setTrip(latest.trip);
          sessionStorage.setItem("roamly_current_trip", JSON.stringify(latest.trip));
        }
        return;
      }

      const data = await res.json();
      if (res.ok && data.trip) {
        setTrip(data.trip);
        sessionStorage.setItem("roamly_current_trip", JSON.stringify(data.trip));
        localStorage.setItem(`roamly_offline_${data.trip.id}`, JSON.stringify(data.trip));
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

  function handleDownloadOffline() {
    if (!trip) return;
    localStorage.setItem(`roamly_offline_${trip.id}`, JSON.stringify(trip));
    const html = buildOfflineHtml(trip);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roamly-${trip.destination.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-offline.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCurrencySwitch(nextCurrency: string) {
    if (!trip || !rates || nextCurrency === trip.currency) return;
    const fromRate = rates[trip.currency] || 1;
    const toRate = rates[nextCurrency] || 1;
    const factor = toRate / fromRate;
    const scale = (v?: number) => (typeof v === "number" ? Math.round(v * factor) : v);

    const updated: Trip = {
      ...trip,
      currency: nextCurrency,
      budget: Math.round(trip.budget * factor),
      days: trip.days.map((d) => ({
        ...d,
        activities: d.activities.map((a) => ({
          ...a,
          cost: scale(a.cost),
          actualCost: scale(a.actualCost),
          costCurrency: nextCurrency,
        })),
      })),
      costBreakdown: trip.costBreakdown
        ? {
            ...trip.costBreakdown,
            transport: Math.round(trip.costBreakdown.transport * factor),
            accommodation: Math.round(trip.costBreakdown.accommodation * factor),
            localTravel: Math.round(trip.costBreakdown.localTravel * factor),
            sightseeing: Math.round(trip.costBreakdown.sightseeing * factor),
            food: Math.round(trip.costBreakdown.food * factor),
            contingency: Math.round(trip.costBreakdown.contingency * factor),
            total: Math.round(trip.costBreakdown.total * factor),
            currency: nextCurrency,
          }
        : undefined,
    };
    handleTripUpdate(updated);
  }

  async function handleVote(activityId: string, vote: 1 | -1) {
    if (!trip) return;
    const res = await fetch(`/api/trips/${trip.id}/votes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activityId, vote }),
    });
    const data = await res.json();
    if (res.ok && data.votes) {
      setVotes(data.votes);
    }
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
    localStorage.setItem(`roamly_offline_${updatedTrip.id}`, JSON.stringify(updatedTrip));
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

  async function handleAddFromDiscovery(place: {
    name: string;
    type: "attraction" | "restaurant" | "hotel";
    address: string;
    lat: number;
    lng: number;
    cost: number;
    rating: number;
    externalUrl?: string;
    source: string;
  }) {
    if (!trip || !trip.days[activeDay]) return;
    const newAct = {
      id: `act-disc-${Date.now()}`,
      dayId: trip.days[activeDay].id,
      name: place.name,
      type: place.type,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
      durationMins: place.type === "hotel" ? 60 : 90,
      cost: place.cost,
      costCurrency: trip.currency,
      costStatus: "estimated" as const,
      costSource: place.source,
      lastUpdated: new Date().toISOString(),
      hasConflict: false,
      isPinned: false,
      rating: place.rating,
      externalUrl: place.externalUrl,
      sortOrder: trip.days[activeDay].activities.length,
    };

    const updated: Trip = {
      ...trip,
      days: trip.days.map((d, idx) =>
        idx === activeDay ? { ...d, activities: [...d.activities, newAct] } : d,
      ),
    };
    handleTripUpdate(updated);
    setShowDiscovery(false);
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

  function handleWeatherAdjust(adjustedDays: Day[]) {
    if (!trip) return;
    handleTripUpdate({ ...trip, days: adjustedDays });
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
      <header className="bg-white border-b border-sand-200 px-3 sm:px-4 h-14 flex items-center justify-between shrink-0 z-30 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href="/dashboard" className="text-ocean-900/50 hover:text-ocean-900 transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div className="truncate">
            <h1 className="font-display font-bold text-ocean-900 text-base leading-tight truncate">
              {trip.title || `${trip.destination} Trip`}
            </h1>
            <p className="text-xs text-ocean-900/50 truncate">
              {formatDate(trip.startDate, "MMM d")} – {formatDate(trip.endDate, "MMM d, yyyy")} ·{" "}
              {trip.numTravelers} traveller{trip.numTravelers > 1 ? "s" : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <select
            aria-label="Language"
            value={locale}
            onChange={(e) => setLocale(e.target.value as LocaleCode)}
            className="hidden xl:block text-xs px-2 py-1.5 rounded-lg border border-sand-200 bg-white text-ocean-900"
          >
            {LOCALES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.flag} {l.code.toUpperCase()}
              </option>
            ))}
          </select>

          <select
            aria-label="Currency"
            value={trip.currency}
            onChange={(e) => handleCurrencySwitch(e.target.value)}
            className="hidden lg:block text-xs px-2 py-1.5 rounded-lg border border-sand-200 bg-white text-ocean-900"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowDiscovery(true)}
            className="hidden md:flex items-center gap-1 text-xs font-medium text-ocean-900/70 hover:text-ocean-900 px-2 py-2 rounded-lg hover:bg-sand-50 transition-colors"
          >
            <Compass size={15} /> {t.explore}
          </button>
          <button
            onClick={() => setShowTransport(true)}
            className="hidden sm:flex items-center gap-1 text-xs font-medium text-ocean-900/70 hover:text-ocean-900 px-2 py-2 rounded-lg hover:bg-sand-50 transition-colors"
          >
            <Train size={15} /> {t.transport}
          </button>
          <button
            onClick={() => setShowWeather(true)}
            className="hidden sm:flex items-center gap-1 text-xs font-medium text-ocean-900/70 hover:text-ocean-900 px-2 py-2 rounded-lg hover:bg-sand-50 transition-colors"
          >
            <CloudSun size={15} /> {t.weather}
          </button>
          <button
            onClick={() => setShowExpenses(true)}
            className="hidden md:flex items-center gap-1 text-xs font-medium text-ocean-900/70 hover:text-ocean-900 px-2 py-2 rounded-lg hover:bg-sand-50 transition-colors"
          >
            <Receipt size={15} /> {t.split}
          </button>
          <button
            onClick={() => setShowCollab(true)}
            className="flex items-center gap-1 text-xs font-medium text-ocean-900/70 hover:text-ocean-900 px-2 py-2 rounded-lg hover:bg-sand-50 transition-colors"
          >
            <Users size={15} /> <span className="hidden xl:inline">{t.team}</span>
          </button>
          <button
            onClick={handleDownloadOffline}
            className="hidden sm:flex items-center gap-1 text-xs font-medium text-ocean-900/70 hover:text-ocean-900 px-2 py-2 rounded-lg hover:bg-sand-50 transition-colors"
            title="Download offline itinerary"
          >
            <Download size={15} />
          </button>
          <NotificationBell trip={trip} />
          <button
            onClick={handleShare}
            className="flex items-center gap-1 text-xs font-medium text-ocean-900/70 hover:text-ocean-900 px-2 py-2 rounded-lg hover:bg-sand-50 transition-colors"
          >
            <Share2 size={15} />
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1 text-xs font-semibold bg-coral-400 hover:bg-coral-500 text-white px-3 py-2 rounded-lg transition-colors disabled:opacity-60"
          >
            <Save size={15} /> {saving ? "…" : savedNotice ? t.saved : t.save}
          </button>
        </div>
      </header>

      {conflictNotice && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-800">
          ⚠️ {conflictNotice}
        </div>
      )}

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
            votes={votes}
            onVote={handleVote}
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

      {/* Phase 2, 3 & 4 Modals */}
      <AssistantPanel trip={trip} onApplyUpdate={handleAssistantUpdate} />
      {showTransport && (
        <TransportComparisonModal trip={trip} onClose={() => setShowTransport(false)} />
      )}
      {showCollab && (
        <CollaborationModal trip={trip} role={role} onClose={() => setShowCollab(false)} />
      )}
      {showExpenses && (
        <ExpenseSplitModal trip={trip} onClose={() => setShowExpenses(false)} />
      )}
      {showDiscovery && (
        <DiscoveryModal
          trip={trip}
          activeDayNumber={(trip.days[activeDay]?.dayNumber) || activeDay + 1}
          onAddPlace={handleAddFromDiscovery}
          onClose={() => setShowDiscovery(false)}
        />
      )}
      {showWeather && (
        <WeatherModal
          trip={trip}
          onApplyWeatherAdjust={handleWeatherAdjust}
          onClose={() => setShowWeather(false)}
        />
      )}
    </div>
  );
}
