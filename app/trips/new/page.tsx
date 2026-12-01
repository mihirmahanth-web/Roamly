"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  MapPin,
  Calendar,
  ChevronRight,
  ChevronLeft,
  Users,
  Sparkles,
  Minus,
  Plus,
} from "lucide-react";
import { cn, formatDate, countDays } from "@/lib/utils";
import { CURRENCIES } from "@/types";
import type { TravelPreferences } from "@/types";
import LocationAutocomplete from "@/components/trip-wizard/LocationAutocomplete";
import PreferencesStep from "@/components/trip-wizard/PreferencesStep";
import { Navbar } from "@/components/layout/Navbar";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select, DateField } from "@/components/ui/Input";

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

  // Step 1 — Trip basics
  const [origin, setOrigin] = useState("");
  const [originCoords, setOriginCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [destination, setDestination] = useState(searchParams.get("dest") || "");
  const [destCoords, setDestCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [startDate, setStartDate] = useState(searchParams.get("startDate") || "");
  const [endDate, setEndDate] = useState(searchParams.get("endDate") || "");
  const initialTravelers = Math.max(
    1,
    Math.min(20, Number(searchParams.get("travelers") || "1") || 1),
  );
  const [travelers, setTravelers] = useState(initialTravelers);

  // Step 2 — Budget
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("USD");

  // Step 3 — Preferences
  const [prefs, setPrefs] = useState<Partial<TravelPreferences>>(DEFAULT_PREFS);

  const numDays = startDate && endDate ? countDays(startDate, endDate) : 0;
  const dateRangeInvalid = Boolean(startDate && endDate && numDays < 1);
  const tooLongInvalid = Boolean(numDays > 30);
  const isStep1Valid =
    Boolean(origin.trim()) &&
    Boolean(destination.trim()) &&
    Boolean(startDate) &&
    Boolean(endDate) &&
    numDays >= 1 &&
    numDays <= 30;
  const isStep2Valid = Boolean(budget) && parseFloat(budget) > 0;

  async function handleGenerate() {
    if (generating) return;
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

      sessionStorage.setItem("roamly_pending_trip", JSON.stringify(payload));

      const res = await fetch("/api/trips/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");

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
    <div className="min-h-screen bg-surface flex flex-col">
      <Navbar showPreferences={false} />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 sm:py-10">
        {/* Stepper */}
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary mb-2">
            <span>Step {step} of 3</span>
            <span>
              {step === 1 ? "Trip basics" : step === 2 ? "Budget" : "Preferences (optional)"}
            </span>
          </div>
          <div className="h-1.5 w-full bg-line rounded-full overflow-hidden">
            <div
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        <Card className="p-6 sm:p-8">
          {/* Step 1: Trip basics */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-semibold text-ink mb-1">Trip basics</h1>
                <p className="text-sm text-ink-secondary">
                  Enter your starting point, destination, travel dates, and group size.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  <MapPin size={13} className="inline mr-1 text-ink-secondary" />
                  Starting location
                </label>
                <LocationAutocomplete
                  value={origin}
                  onChange={setOrigin}
                  onSelect={(place) => {
                    setOrigin(place.name);
                    setOriginCoords({ lat: place.lat, lng: place.lng });
                  }}
                  placeholder="Home city or airport"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  <MapPin size={13} className="inline mr-1 text-accent" />
                  Destination
                </label>
                <LocationAutocomplete
                  value={destination}
                  onChange={setDestination}
                  onSelect={(place) => {
                    setDestination(place.name);
                    setDestCoords({ lat: place.lat, lng: place.lng });
                  }}
                  placeholder="Destination city or country"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ink mb-1.5">
                    <Calendar size={13} className="inline mr-1 text-ink-secondary" />
                    Departure
                  </label>
                  <DateField
                    value={startDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink mb-1.5">
                    <Calendar size={13} className="inline mr-1 text-ink-secondary" />
                    Return
                  </label>
                  <DateField
                    value={endDate}
                    min={startDate || new Date().toISOString().split("T")[0]}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>

              {dateRangeInvalid && (
                <p className="text-xs text-status-conflict">
                  Return date must be on or after the departure date.
                </p>
              )}
              {tooLongInvalid && (
                <p className="text-xs text-status-conflict">
                  Trips can be up to 30 days long.
                </p>
              )}
              {numDays > 0 && numDays <= 30 && (
                <p className="text-xs font-medium text-status-live">
                  {numDays} day{numDays > 1 ? "s" : ""} · {formatDate(startDate)} –{" "}
                  {formatDate(endDate)}
                </p>
              )}

              <div>
                <label className="block text-xs font-medium text-ink mb-2">
                  <Users size={13} className="inline mr-1 text-ink-secondary" />
                  Travelers
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Decrease travelers"
                    onClick={() => setTravelers(Math.max(1, travelers - 1))}
                    className="w-11 h-11 rounded-full border border-line flex items-center justify-center hover:bg-surface transition-colors"
                  >
                    <Minus size={15} />
                  </button>
                  <span className="text-base font-semibold text-ink w-8 text-center">
                    {travelers}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase travelers"
                    onClick={() => setTravelers(Math.min(20, travelers + 1))}
                    className="w-11 h-11 rounded-full border border-line flex items-center justify-center hover:bg-surface transition-colors"
                  >
                    <Plus size={15} />
                  </button>
                  <span className="text-xs text-ink-secondary">
                    {travelers === 1 ? "Solo trip" : `Group of ${travelers}`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Budget */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-semibold text-ink mb-1">Trip budget</h1>
                <p className="text-sm text-ink-secondary">
                  Set your total budget and preferred display currency.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  Total trip budget
                </label>
                <div className="flex gap-3">
                  <Select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="min-w-[110px]"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </Select>
                  <Input
                    type="number"
                    min="1"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="e.g. 2500"
                    className="flex-1"
                  />
                </div>
                {budget !== "" && parseFloat(budget) <= 0 && (
                  <p className="mt-1.5 text-xs text-status-conflict">
                    Budget must be greater than zero.
                  </p>
                )}
                <p className="mt-2 text-xs text-ink-secondary">
                  Total across {travelers} traveler{travelers > 1 ? "s" : ""} for {numDays} day
                  {numDays > 1 ? "s" : ""}.
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-ink-secondary mb-2">
                  Quick presets for {numDays} day{numDays > 1 ? "s" : ""}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { label: "Budget", multiplier: 60, style: "backpacker" },
                    { label: "Moderate", multiplier: 150, style: "moderate" },
                    { label: "Luxury", multiplier: 400, style: "luxury" },
                  ].map((preset) => {
                    const amount = preset.multiplier * Math.max(1, numDays) * travelers;
                    const active = budget === amount.toString();
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setBudget(amount.toString());
                          setPrefs((p) => ({
                            ...p,
                            travelStyle: preset.style as TravelPreferences["travelStyle"],
                          }));
                        }}
                        className={cn(
                          "p-3.5 rounded-card border text-left transition-colors min-h-[44px]",
                          active
                            ? "border-accent bg-accent-soft"
                            : "border-line bg-canvas hover:border-ink/30",
                        )}
                      >
                        <div className="text-xs font-medium text-ink-secondary">
                          {preset.label}
                        </div>
                        <div className="text-sm font-semibold text-ink mt-0.5">
                          {currency} {amount.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-ink-muted">
                          {currency} {preset.multiplier}/day
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Preferences */}
          {step === 3 && (
            <div>
              <div className="mb-6">
                <h1 className="text-2xl font-semibold text-ink mb-1">Travel preferences</h1>
                <p className="text-sm text-ink-secondary">
                  Optional. Skip any section to use sensible defaults.
                </p>
              </div>
              <PreferencesStep prefs={prefs} onChange={setPrefs} />
            </div>
          )}

          {error && (
            <div className="mt-5 p-3 rounded-[10px] status-conflict text-xs font-medium">
              {error}
            </div>
          )}

          {/* Footer controls */}
          <div className="flex items-center justify-between mt-8 pt-6 border-t border-line">
            {step > 1 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep((s) => (s - 1) as WizardStep)}
                disabled={generating}
              >
                <ChevronLeft size={16} /> Back
              </Button>
            ) : (
              <Link
                href="/"
                className="text-sm font-medium text-ink-secondary hover:text-ink px-2 py-2"
              >
                Cancel
              </Link>
            )}

            {step < 3 ? (
              <Button
                type="button"
                disabled={step === 1 ? !isStep1Valid : !isStep2Valid}
                onClick={() => setStep((s) => (s + 1) as WizardStep)}
              >
                Continue <ChevronRight size={16} />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
              >
                {generating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Generating itinerary...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} /> Generate itinerary
                  </>
                )}
              </Button>
            )}
          </div>
        </Card>
      </main>
    </div>
  );
}

export default function NewTripPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface">
          <div className="w-8 h-8 border-2 border-line border-t-accent rounded-full animate-spin" />
        </div>
      }
    >
      <NewTripWizard />
    </Suspense>
  );
}
