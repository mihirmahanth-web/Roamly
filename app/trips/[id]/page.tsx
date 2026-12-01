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
import CostBreakdownPanel from "@/components/cost/CostBreakdownPanel";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Tooltip } from "@/components/ui/Tooltip";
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
  Wallet,
  MoreHorizontal,
  Map as MapIcon,
  X,
} from "lucide-react";
import Link from "next/link";
import { formatCurrency, formatDate } from "@/lib/utils";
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

  // Modals & drawers
  const [showTransport, setShowTransport] = useState(false);
  const [showCollab, setShowCollab] = useState(false);
  const [showExpenses, setShowExpenses] = useState(false);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const [showWeather, setShowWeather] = useState(false);
  const [showBudget, setShowBudget] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [mobileMapOpen, setMobileMapOpen] = useState(false);

  const [locale, setLocale] = useState<LocaleCode>("en");
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [ratesUpdatedAt, setRatesUpdatedAt] = useState<number | null>(null);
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
      .catch(() => setLoading(false));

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
        if (d?.timestamp) setRatesUpdatedAt(d.timestamp);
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
          err.error || "Another collaborator updated this trip. Reloading latest version.",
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
    alert(`Share link copied:\n${url}`);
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
    if (res.ok && data.votes) setVotes(data.votes);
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
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="text-center">
          <div className="w-9 h-9 border-2 border-line border-t-accent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-ink-secondary">Loading trip...</p>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface p-4">
        <div className="text-center">
          <p className="text-base font-semibold text-ink mb-2">Trip not found</p>
          <Link href="/trips/new" className="text-sm text-accent hover:underline">
            Plan a new trip
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-canvas">
      {/* Compact Header */}
      <header className="bg-canvas border-b border-line px-3 sm:px-4 h-16 flex items-center justify-between shrink-0 z-30 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/dashboard"
            aria-label="Back to dashboard"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-ink-secondary hover:text-ink hover:bg-surface transition-colors"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="truncate">
            <h1 className="font-semibold text-ink text-sm sm:text-base leading-tight truncate">
              {trip.title || `${trip.destination} Trip`}
            </h1>
            <p className="text-xs text-ink-secondary truncate">
              {formatDate(trip.startDate, "MMM d")} – {formatDate(trip.endDate, "MMM d, yyyy")} ·{" "}
              {trip.numTravelers} traveler{trip.numTravelers > 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {/* Expenses chip + compact icon toolbar + More menu */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowBudget(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-line bg-surface hover:border-ink/30 text-xs font-semibold text-ink transition-colors"
          >
            <Wallet size={14} className="text-accent" />
            <span>
              {formatCurrency(trip.costBreakdown?.total || trip.budget, trip.currency)}
            </span>
          </button>

          <div className="hidden md:flex items-center gap-1">
            <Tooltip label={t.explore}>
              <button
                type="button"
                aria-label={t.explore}
                onClick={() => setShowDiscovery(true)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface transition-colors"
              >
                <Compass size={16} />
              </button>
            </Tooltip>
            <Tooltip label={t.transport}>
              <button
                type="button"
                aria-label={t.transport}
                onClick={() => setShowTransport(true)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface transition-colors"
              >
                <Train size={16} />
              </button>
            </Tooltip>
            <Tooltip label={t.weather}>
              <button
                type="button"
                aria-label={t.weather}
                onClick={() => setShowWeather(true)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface transition-colors"
              >
                <CloudSun size={16} />
              </button>
            </Tooltip>
          </div>

          <NotificationBell trip={trip} />

          {/* More menu */}
          <div className="relative">
            <Tooltip label="More">
              <button
                type="button"
                aria-label="More actions"
                onClick={() => setShowMoreMenu((v) => !v)}
                className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface transition-colors"
              >
                <MoreHorizontal size={16} />
              </button>
            </Tooltip>

            {showMoreMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-canvas border border-line rounded-card shadow-float p-2 z-[1200] space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowDiscovery(true);
                  }}
                  className="md:hidden w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-xs font-medium text-ink hover:bg-surface text-left"
                >
                  <Compass size={14} /> {t.explore}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowTransport(true);
                  }}
                  className="md:hidden w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-xs font-medium text-ink hover:bg-surface text-left"
                >
                  <Train size={14} /> {t.transport}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowWeather(true);
                  }}
                  className="md:hidden w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-xs font-medium text-ink hover:bg-surface text-left"
                >
                  <CloudSun size={14} /> {t.weather}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowCollab(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-xs font-medium text-ink hover:bg-surface text-left"
                >
                  <Users size={14} /> {t.team}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowExpenses(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-xs font-medium text-ink hover:bg-surface text-left"
                >
                  <Receipt size={14} /> {t.split}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    handleDownloadOffline();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-xs font-medium text-ink hover:bg-surface text-left"
                >
                  <Download size={14} /> {t.offline}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    handleShare();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-xs font-medium text-ink hover:bg-surface text-left"
                >
                  <Share2 size={14} /> {t.share}
                </button>

                <div className="pt-2 mt-1 border-t border-line flex gap-2 px-1">
                  <select
                    aria-label="Language"
                    value={locale}
                    onChange={(e) => setLocale(e.target.value as LocaleCode)}
                    className="flex-1 h-8 px-2 rounded-[8px] border border-line bg-canvas text-xs"
                  >
                    {LOCALES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.code.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Currency"
                    value={trip.currency}
                    onChange={(e) => handleCurrencySwitch(e.target.value)}
                    className="flex-1 h-8 px-2 rounded-[8px] border border-line bg-canvas text-xs"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={saving}
            className="min-h-[36px] px-4"
          >
            <Save size={14} />
            <span>{saving ? "Saving..." : savedNotice ? t.saved : t.save}</span>
          </Button>
        </div>
      </header>

      {conflictNotice && (
        <div className="status-conflict px-4 py-2 text-xs font-medium border-b border-[#FECACA]">
          {conflictNotice}
        </div>
      )}

      {/* Two-pane desktop layout: Left Itinerary, Right Map */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 lg:w-[58%] xl:w-[56%] overflow-hidden">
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

        <div className="hidden lg:block lg:w-[42%] xl:w-[44%] border-l border-line relative">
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

      {/* Mobile: toggleable Map bottom sheet */}
      <div className="lg:hidden fixed bottom-5 left-5 z-[1100]">
        <Button
          type="button"
          variant="secondary"
          onClick={() => setMobileMapOpen(true)}
          className="shadow-float"
        >
          <MapIcon size={15} /> Map
        </Button>
      </div>

      {mobileMapOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[1200] bg-ink/40 flex flex-col justify-end"
          onClick={() => setMobileMapOpen(false)}
        >
          <div
            className="bg-canvas rounded-t-[16px] border-t border-line h-[72vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-line flex items-center justify-between">
              <span className="text-sm font-semibold text-ink">Trip map</span>
              <button
                type="button"
                aria-label="Close map"
                onClick={() => setMobileMapOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-surface"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1">
              <TripMap
                trip={trip}
                activeDay={activeDay}
                selectedActivityId={selectedActivityId}
                focusCoords={mapFocusCoords}
                onMarkerClick={(id) => {
                  handleMarkerClick(id);
                  setMobileMapOpen(false);
                }}
                onAddLocation={handleAddLocationFromMap}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <AssistantPanel trip={trip} onApplyUpdate={handleAssistantUpdate} />

      {showBudget && trip.costBreakdown && (
        <Modal
          title="Trip budget"
          subtitle={`Base currency: ${trip.currency}${ratesUpdatedAt ? ` · Rates updated ${new Date(ratesUpdatedAt).toLocaleDateString()}` : ""}`}
          onClose={() => setShowBudget(false)}
          maxWidth="max-w-5xl"
        >
          <CostBreakdownPanel
            breakdown={trip.costBreakdown}
            currency={trip.currency}
            trip={trip}
            onTripUpdate={handleTripUpdate}
            onCurrencyChange={handleCurrencySwitch}
            ratesUpdatedAt={ratesUpdatedAt}
          />
        </Modal>
      )}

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
          activeDayNumber={trip.days[activeDay]?.dayNumber || activeDay + 1}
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
