"use client";

import { useState } from "react";
import { formatCurrency } from "@/lib/utils";
import type { CostBreakdown, Trip } from "@/types";
import type { BudgetOptimisationResult } from "@/lib/cost/budget-optimiser";
import { Sparkles, AlertTriangle } from "lucide-react";

const CATEGORIES = [
  { key: "transport", label: "Transport", emoji: "✈️", desc: "Flights, trains, buses" },
  { key: "accommodation", label: "Accommodation", emoji: "🏨", desc: "Hotels, hostels, etc." },
  { key: "localTravel", label: "Local travel", emoji: "🚇", desc: "Taxis, metro, rideshare" },
  { key: "sightseeing", label: "Sightseeing", emoji: "🏛️", desc: "Attractions & entry fees" },
  { key: "food", label: "Food & drink", emoji: "🍽️", desc: "Restaurants & groceries" },
  { key: "contingency", label: "Contingency (10%)", emoji: "🛡️", desc: "Buffer for surprises" },
] as const;

export default function CostBreakdownPanel({
  breakdown,
  currency,
  trip,
  onTripUpdate,
}: {
  breakdown: CostBreakdown;
  currency: string;
  trip?: Trip;
  onTripUpdate?: (trip: Trip) => void;
}) {
  const total = breakdown.total || 0;
  const [maxBudgetInput, setMaxBudgetInput] = useState(String(trip?.budget || total));
  const [optimising, setOptimising] = useState(false);
  const [result, setResult] = useState<BudgetOptimisationResult | null>(null);

  async function handleCheckBudget() {
    if (!trip) return;
    const val = Number(maxBudgetInput);
    if (!val || val <= 0) return;
    setOptimising(true);
    try {
      const res = await fetch("/api/trips/budget-optimise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trip, maxBudget: val }),
      });
      const data = await res.json();
      if (res.ok) setResult(data);
    } finally {
      setOptimising(false);
    }
  }

  function applyCheaperPlan() {
    if (!trip || !onTripUpdate || !result) return;
    onTripUpdate({
      ...trip,
      budget: result.targetBudget,
      preferences: result.updatedPreferences,
      costBreakdown: result.updatedCostBreakdown,
    });
    setResult(null);
  }

  return (
    <div className="border-b border-sand-100 bg-sand-50 p-4">
      <div className="space-y-2">
        {CATEGORIES.map((cat) => {
          const amount = breakdown[cat.key as keyof CostBreakdown] as number;
          if (!amount) return null;
          const pct = total > 0 ? Math.round((amount / total) * 100) : 0;

          return (
            <div key={cat.key} className="flex items-center gap-3">
              <span className="text-base w-6 text-center">{cat.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline mb-0.5">
                  <span className="text-xs font-medium text-ocean-900">{cat.label}</span>
                  <span className="text-xs font-semibold text-ocean-900">
                    {formatCurrency(amount, currency)}
                  </span>
                </div>
                <div className="h-1.5 bg-sand-200 rounded-full overflow-hidden">
                  <div className="h-full bg-coral-400 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <span className="text-xs text-ocean-900/40 w-8 text-right">{pct}%</span>
            </div>
          );
        })}

        <div className="pt-2 mt-2 border-t border-sand-200 flex justify-between items-center">
          <span className="text-sm font-bold text-ocean-900">Estimated Total</span>
          <span className="text-base font-bold text-coral-500">
            {formatCurrency(total, currency)}
          </span>
        </div>

        {/* Phase 2: Budget Cap & Cheaper Alternatives */}
        {trip && onTripUpdate && (
          <div className="pt-3 mt-2 border-t border-sand-200 space-y-2">
            <label className="block text-xs font-semibold text-ocean-900">
              Max trip budget ({currency})
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                value={maxBudgetInput}
                onChange={(e) => setMaxBudgetInput(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-sand-200 text-xs bg-white"
              />
              <button
                type="button"
                onClick={handleCheckBudget}
                disabled={optimising}
                className="flex items-center gap-1 text-xs font-semibold bg-teal-500 hover:bg-teal-600 text-white px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
              >
                <Sparkles size={12} />
                {optimising ? "Checking…" : "Optimise budget"}
              </button>
            </div>

            {result && (
              <div className="p-2.5 rounded-xl bg-white border border-sand-200 space-y-2">
                {result.withinBudget && result.suggestions.length === 0 ? (
                  <p className="text-xs text-teal-700 font-medium">
                    ✓ Your trip is within your {formatCurrency(result.targetBudget, currency)} budget.
                  </p>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                      <AlertTriangle size={13} />
                      <span>
                        Projected: {formatCurrency(result.newTotal, currency)} (was{" "}
                        {formatCurrency(result.previousTotal, currency)})
                      </span>
                    </div>
                    {result.suggestions.map((s) => (
                      <div key={s.id} className="text-xs text-ocean-900/80 pl-1">
                        • <span className="font-medium">{s.title}</span> — saves ~
                        {formatCurrency(s.estimatedSavings, currency)}
                      </div>
                    ))}
                    {result.suggestions.length > 0 && (
                      <button
                        type="button"
                        onClick={applyCheaperPlan}
                        className="w-full text-xs font-semibold bg-coral-400 hover:bg-coral-500 text-white py-1.5 rounded-lg transition-colors"
                      >
                        Apply cheaper plan
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-ocean-900/40 mt-1">
          🟡 Cost estimates — verify with booking platforms before travel.
        </p>
      </div>
    </div>
  );
}
