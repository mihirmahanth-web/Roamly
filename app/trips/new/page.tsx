"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { MapPin, Calendar, ChevronRight, ChevronLeft, Users, Sparkles } from "lucide-react";
import { cn, formatDate, countDays } from "@/lib/utils";
import { CURRENCIES } from "@/types";
import type { TravelPreferences } from "@/types";
import LocationAutocomplete from "@/components/trip-wizard/LocationAutocomplete";
import PreferencesStep from "@/components/trip-wizard/PreferencesStep";

type WizardStep = 1 | 2 | 3;

const DEFAULT_PREFS: Partial<TravelPreferences> = {
  interests: [],
  travelStyle: "moderate",
  activityPace: "moderate",
  foodPreferences: [],
  accommodationType: "hotel",
  preferredTransport: "mixed",
  accessibilityNeeds: [],
  sightseeingDuration: "full-day",
};

function NewTripWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<WizardStep>(1);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  // Step 1 — Where & When
  const [origin, setOrigin] = useState("");
  const [originCoords, setOriginCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [destination, setDestination] = useState(searchParams.get("dest") || "");
  const [destCoords, setDestCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [travelers, setTravelers] = useState(1);

  // Step 2 — Budget
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("USD");

  // Step 3 — Preferences
  const [prefs, setPrefs] = useState<Partial<TravelPreferences>>(DEFAULT_PREFS);

  const numDays = startDate && endDate ? countDays(startDate, endDate) : 0;
  const isStep1Valid = origin && destination && startDate && endDate && numDays > 0;
  const isStep2Valid = budget && parseFloat(budget) > 0;

  async function handleGenerate() {
    setGenerating(true);
    setError("");

    try {
      const payload = {
        origin,
        destination,
        originLat: originCoords?.lat,
        originLng: originCoords?.lng,
        destLat: destCoords?.lat,
        destLng: destCoords?.lng,
        startDate,
        endDate,
        budget: parseFloat(budget),
        currency,
        numTravelers: travelers,
        preferences: prefs,
      };

      // Store trip data in sessionStorage for the result page
      sessionStorage.setItem("roamly_pending_trip", JSON.stringify(payload));

      // Generate itinerary
      const res = await fetch("/api/trips/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");

      // Store generated itinerary
      const trip = {
        ...payload,
        id: `trip-${Date.now()}`,
        shareToken: Math.random().toString(36).slice(2),
        status: "generated",
        title: `${destination} Trip`,
        days: data.days,
        costBreakdown: data.costBreakdown,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      sessionStorage.setItem("roamly_current_trip", JSON.stringify(trip));
      router.push(`/trips/${trip.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate itinerary");
      setGenerating(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sand-50 to-white">
      {/* Header */}
      <header className="border-b border-sand-200 bg-white/80 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl">✈️</span>
            <span className="font-display font-bold text-xl text-ocean-900">Roamly</span>
          </Link>
          <span className="text-sm text-ocean-900/50">Step {step} of 3</span>
        </div>
      </header>

      {/* Progress bar */}
      <div className="bg-sand-100">
        <div
          className="h-1 bg-coral-400 transition-all duration-500"
          style={{ width: `${(step / 3) * 100}%` }}
        />
      </div>

      <main className="max-w-2xl mx-auto px-4 py-10">
        {/* Step 1: Origin, Destination, Dates */}
        {step === 1 && (
          <div className="animate-fade-in">
            <div className="mb-8">
              <h1 className="font-display text-3xl font-bold text-ocean-900 mb-2">Where are you going?</h1>
              <p className="text-ocean-900/60">Start by telling us your trip details</p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-ocean-900 mb-2">
                  <MapPin size={15} className="inline mr-1 text-coral-400" />
                  Flying from
                </label>
                <LocationAutocomplete
                  value={origin}
                  onChange={setOrigin}
                  onSelect={(place) => { setOrigin(place.name); setOriginCoords({ lat: place.lat, lng: place.lng }); }}
                  placeholder="Your home city or airport…"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-ocean-900 mb-2">
                  <MapPin size={15} className="inline mr-1 text-teal-500" />
                  Going to
                </label>
                <LocationAutocomplete
                  value={destination}
                  onChange={setDestination}
                  onSelect={(place) => { setDestination(place.name); setDestCoords({ lat: place.lat, lng: place.lng }); }}
                  placeholder="Destination city or country…"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ocean-900 mb-2">
                    <Calendar size={15} className="inline mr-1 text-coral-400" />
                    Departure
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-sand-200 text-sm text-ocean-900 focus:outline-none focus:ring-2 focus:ring-coral-300 focus:border-coral-400"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ocean-900 mb-2">
                    <Calendar size={15} className="inline mr-1 text-teal-500" />
                    Return
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate || new Date().toISOString().split("T")[0]}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-sand-200 text-sm text-ocean-900 focus:outline-none focus:ring-2 focus:ring-coral-300 focus:border-coral-400"
                  />
                </div>
              </div>

              {numDays > 0 && (
                <div className="text-sm text-teal-600 font-medium">
                  ✓ {numDays} day{numDays > 1 ? "s" : ""} · {formatDate(startDate)} – {formatDate(endDate)}
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-ocean-900 mb-2">
                  <Users size={15} className="inline mr-1 text-coral-400" />
                  Travellers
                </label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setTravelers(Math.max(1, travelers - 1))}
                    className="w-9 h-9 rounded-lg border border-sand-200 flex items-center justify-center hover:border-coral-300 transition-colors font-medium"
                  >
                    −
                  </button>
                  <span className="text-lg font-semibold text-ocean-900 w-6 text-center">{travelers}</span>
                  <button
                    onClick={() => setTravelers(Math.min(20, travelers + 1))}
                    className="w-9 h-9 rounded-lg border border-sand-200 flex items-center justify-center hover:border-coral-300 transition-colors font-medium"
                  >
                    +
                  </button>
                  <span className="text-sm text-ocean-900/50">{travelers === 1 ? "Solo trip" : `Group of ${travelers}`}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Budget */}
        {step === 2 && (
          <div className="animate-fade-in">
            <div className="mb-8">
              <h1 className="font-display text-3xl font-bold text-ocean-900 mb-2">What&apos;s your budget?</h1>
              <p className="text-ocean-900/60">We&apos;ll build a plan that fits your spending</p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-ocean-900 mb-2">Total trip budget</label>
                <div className="flex gap-3">
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="px-3 py-2.5 rounded-lg border border-sand-200 text-sm text-ocean-900 focus:outline-none focus:ring-2 focus:ring-coral-300 bg-white min-w-[90px]"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.symbol} {c.code}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="e.g. 3000"
                    className="flex-1 px-3 py-2.5 rounded-lg border border-sand-200 text-sm text-ocean-900 placeholder-ocean-900/30 focus:outline-none focus:ring-2 focus:ring-coral-300 focus:border-coral-400"
                  />
                </div>
                <p className="mt-2 text-xs text-ocean-900/40">
                  This is your total budget for all {travelers} traveller{travelers > 1 ? "s" : ""} across {numDays} days.
                </p>
              </div>

              {/* Budget presets */}
              <div>
                <p className="text-sm text-ocean-900/50 mb-2">Quick estimates for {numDays} days</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Budget", multiplier: 60, style: "backpacker" },
                    { label: "Moderate", multiplier: 150, style: "moderate" },
                    { label: "Luxury", multiplier: 400, style: "luxury" },
                  ].map((preset) => {
                    const amount = preset.multiplier * numDays * travelers;
                    return (
                      <button
                        key={preset.label}
                        onClick={() => {
                          setBudget(amount.toString());
                          setPrefs((p) => ({ ...p, travelStyle: preset.style as TravelPreferences["travelStyle"] }));
                        }}
                        className={cn(
                          "p-3 rounded-xl border text-left transition-all",
                          budget === amount.toString()
                            ? "border-coral-400 bg-coral-50"
                            : "border-sand-200 hover:border-coral-200",
                        )}
                      >
                        <div className="text-xs font-medium text-ocean-900/60">{preset.label}</div>
                        <div className="text-sm font-bold text-ocean-900">~{currency} {amount.toLocaleString()}</div>
                        <div className="text-xs text-ocean-900/40">{currency} {preset.multiplier}/day</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Preferences */}
        {step === 3 && (
          <div className="animate-fade-in">
            <div className="mb-8">
              <h1 className="font-display text-3xl font-bold text-ocean-900 mb-2">Your travel style</h1>
              <p className="text-ocean-900/60">Skip anything you don&apos;t mind. We&apos;ll use sensible defaults.</p>
            </div>
            <PreferencesStep prefs={prefs} onChange={setPrefs} />
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between items-center mt-8 pt-6 border-t border-sand-100">
          {step > 1 ? (
            <button
              onClick={() => setStep((s) => (s - 1) as WizardStep)}
              className="flex items-center gap-2 text-sm font-medium text-ocean-900/60 hover:text-ocean-900 transition-colors"
            >
              <ChevronLeft size={18} /> Back
            </button>
          ) : (
            <Link href="/" className="text-sm text-ocean-900/40 hover:text-ocean-900/60">
              Cancel
            </Link>
          )}

          {step < 3 ? (
            <button
              disabled={step === 1 ? !isStep1Valid : !isStep2Valid}
              onClick={() => setStep((s) => (s + 1) as WizardStep)}
              className="flex items-center gap-2 bg-coral-400 hover:bg-coral-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-xl transition-colors"
            >
              Continue <ChevronRight size={18} />
            </button>
          ) : (
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="flex items-center gap-2 bg-coral-400 hover:bg-coral-500 disabled:opacity-60 text-white font-semibold px-8 py-3 rounded-xl transition-colors"
            >
              {generating ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating your trip…
                </>
              ) : (
                <>
                  <Sparkles size={18} /> Generate itinerary
                </>
              )}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

export default function NewTripPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-sand-50">
          <div className="w-10 h-10 border-4 border-sand-200 border-t-coral-400 rounded-full animate-spin" />
        </div>
      }
    >
      <NewTripWizard />
    </Suspense>
  );
}
