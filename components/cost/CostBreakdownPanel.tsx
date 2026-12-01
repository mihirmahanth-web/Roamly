"use client";

import { useMemo, useState } from "react";
import { formatCurrency } from "@/lib/utils";
import { CURRENCIES, type Activity, type CostBreakdown, type Trip } from "@/types";
import type { BudgetOptimisationResult } from "@/lib/cost/budget-optimiser";
import { Sparkles, AlertTriangle } from "lucide-react";
import { Card, StatusBadge } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";

const CATEGORIES = [
  { key: "transport", actType: "transport", label: "Transport", color: "#1F4EF5" },
  { key: "accommodation", actType: "hotel", label: "Accommodation", color: "#111114" },
  { key: "localTravel", actType: "other", label: "Local travel", color: "#6366F1" },
  { key: "sightseeing", actType: "attraction", label: "Sightseeing", color: "#0D9488" },
  { key: "food", actType: "restaurant", label: "Food & drink", color: "#D97706" },
  { key: "contingency", actType: null, label: "Contingency (10%)", color: "#8E8E99" },
] as const;

export default function CostBreakdownPanel({
  breakdown,
  currency,
  trip,
  onTripUpdate,
  onCurrencyChange,
  ratesUpdatedAt,
}: {
  breakdown: CostBreakdown;
  currency: string;
  trip?: Trip;
  onTripUpdate?: (trip: Trip) => void;
  onCurrencyChange?: (nextCurrency: string) => void;
  ratesUpdatedAt?: number | null;
}) {
  const [tab, setTab] = useState<"overview" | "optimise">("overview");
  const total = breakdown.total || 0;
  const [maxBudgetInput, setMaxBudgetInput] = useState(String(trip?.budget || total));
  const [optimising, setOptimising] = useState(false);
  const [result, setResult] = useState<BudgetOptimisationResult | null>(null);

  const entriesByCategory = useMemo(() => {
    const map: Record<string, Array<{ dayNumber: number; act: Activity }>> = {};
    for (const cat of CATEGORIES) map[cat.key] = [];
    for (const day of trip?.days || []) {
      for (const act of day.activities) {
        const matched = CATEGORIES.find((c) => c.actType === act.type);
        const key = matched ? matched.key : "localTravel";
        map[key].push({ dayNumber: day.dayNumber, act });
      }
    }
    return map;
  }, [trip?.days]);

  const actualTotal = useMemo(() => {
    const travelers = trip?.numTravelers || 1;
    let sum = 0;
    for (const day of trip?.days || []) {
      for (const act of day.activities) {
        if (act.actualCost !== undefined) sum += act.actualCost * travelers;
      }
    }
    return sum;
  }, [trip?.days, trip?.numTravelers]);

  const budgetCap = trip?.budget || total;
  const remaining = budgetCap - (actualTotal > 0 ? actualTotal : total);

  // Donut chart SVG geometry
  const donutSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return CATEGORIES.map((cat) => {
      const val = (breakdown[cat.key as keyof CostBreakdown] as number) || 0;
      const pct = total > 0 ? val / total : 0;
      const dash = pct * circumference;
      const seg = {
        ...cat,
        val,
        pct: Math.round(pct * 100),
        dashArray: `${dash} ${circumference - dash}`,
        dashOffset: -offset,
      };
      offset += dash;
      return seg;
    }).filter((s) => s.val > 0);
  }, [breakdown, total]);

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
    <div className="p-5 sm:p-6 space-y-6 bg-canvas">
      {/* Top Bar: Pill Tabs + Currency Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: "overview", label: "Budget overview" },
            { id: "optimise", label: "Budget optimiser" },
          ]}
          active={tab}
          onChange={setTab}
        />

        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-secondary">
            Base: <strong className="text-ink">{currency}</strong>
            {ratesUpdatedAt
              ? ` · Rates ${new Date(ratesUpdatedAt).toLocaleDateString()}`
              : ""}
          </span>
          {onCurrencyChange && (
            <Select
              aria-label="Display currency"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value)}
              className="min-h-[38px] text-xs"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </Select>
          )}
        </div>
      </div>

      {tab === "overview" ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
          {/* Left Column: Category Blocks + Tables */}
          <div className="space-y-4">
            {CATEGORIES.map((cat) => {
              const subtotal = (breakdown[cat.key as keyof CostBreakdown] as number) || 0;
              const rows = entriesByCategory[cat.key] || [];
              return (
                <Card key={cat.key} className="overflow-hidden">
                  <div className="px-4 py-3 bg-surface border-b border-line flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-sm font-semibold text-ink">{cat.label}</span>
                    </div>
                    <span className="text-sm font-semibold text-ink">
                      {formatCurrency(subtotal, currency)}
                    </span>
                  </div>

                  {rows.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-line text-ink-muted">
                            <th className="py-2 px-4 font-medium">Entry</th>
                            <th className="py-2 px-3 font-medium">Day</th>
                            <th className="py-2 px-3 font-medium">Est.</th>
                            <th className="py-2 px-3 font-medium">Actual</th>
                            <th className="py-2 px-4 font-medium text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {rows.map(({ dayNumber, act }) => (
                            <tr key={act.id} className="hover:bg-surface/60">
                              <td className="py-2.5 px-4 font-medium text-ink">{act.name}</td>
                              <td className="py-2.5 px-3 text-ink-secondary">D{dayNumber}</td>
                              <td className="py-2.5 px-3 text-ink-secondary">
                                {act.cost != null
                                  ? formatCurrency(act.cost, act.costCurrency || currency)
                                  : "-"}
                              </td>
                              <td className="py-2.5 px-3 text-ink font-medium">
                                {act.actualCost != null
                                  ? formatCurrency(act.actualCost, act.costCurrency || currency)
                                  : "-"}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <StatusBadge status={act.costStatus} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="px-4 py-2.5 text-xs text-ink-secondary">
                      Calculated at trip level ({formatCurrency(subtotal, currency)}).
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Right Column: Total Budget Card + Donut Chart + Legend */}
          <div className="space-y-4 lg:sticky lg:top-4">
            <Card className="p-5 space-y-4">
              <div>
                <p className="text-xs text-ink-secondary">Estimated trip total</p>
                <p className="text-2xl font-semibold text-ink mt-0.5">
                  {formatCurrency(total, currency)}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-line text-xs">
                <div>
                  <span className="text-ink-muted block">Target</span>
                  <span className="font-semibold text-ink">
                    {formatCurrency(budgetCap, currency)}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block">Actual logged</span>
                  <span className="font-semibold text-ink">
                    {formatCurrency(actualTotal, currency)}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block">Remaining</span>
                  <span
                    className={`font-semibold ${
                      remaining < 0 ? "text-status-conflict" : "text-status-live"
                    }`}
                  >
                    {formatCurrency(remaining, currency)}
                  </span>
                </div>
              </div>

              {/* Donut Chart */}
              <div className="flex items-center justify-center py-2">
                <svg width="150" height="150" viewBox="0 0 150 150" aria-label="Cost breakdown donut chart">
                  <circle
                    cx="75"
                    cy="75"
                    r="56"
                    fill="none"
                    stroke="#F7F7F8"
                    strokeWidth="18"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.key}
                      cx="75"
                      cy="75"
                      r="56"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="18"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      transform="rotate(-90 75 75)"
                    />
                  ))}
                  <text
                    x="75"
                    y="72"
                    textAnchor="middle"
                    className="fill-[#5B5B66] text-[10px]"
                  >
                    Total
                  </text>
                  <text
                    x="75"
                    y="88"
                    textAnchor="middle"
                    className="fill-[#111114] text-[13px] font-semibold"
                  >
                    {formatCurrency(total, currency)}
                  </text>
                </svg>
              </div>

              {/* Legend with percentage pills */}
              <div className="space-y-2 pt-2 border-t border-line">
                {donutSegments.map((seg) => (
                  <div key={seg.key} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="text-ink">{seg.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-ink">
                        {formatCurrency(seg.val, currency)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-surface border border-line text-[11px] text-ink-secondary">
                        {seg.pct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : (
        /* Budget Optimiser Tab */
        <Card className="p-5 max-w-xl space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-ink">Adjust maximum budget</h3>
            <p className="text-xs text-ink-secondary mt-0.5">
              Compare your trip estimate against a target cap and review cheaper tier suggestions.
            </p>
          </div>

          <div className="flex gap-2">
            <Input
              type="number"
              min="1"
              value={maxBudgetInput}
              onChange={(e) => setMaxBudgetInput(e.target.value)}
              className="flex-1"
            />
            <Button type="button" onClick={handleCheckBudget} disabled={optimising}>
              <Sparkles size={14} />
              {optimising ? "Checking..." : "Optimise budget"}
            </Button>
          </div>

          {result && (
            <div className="p-4 rounded-card bg-surface border border-line space-y-3">
              {result.withinBudget && result.suggestions.length === 0 ? (
                <p className="text-xs font-medium text-status-live">
                  Your trip is within your {formatCurrency(result.targetBudget, currency)} budget.
                </p>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-xs font-semibold text-status-estimated">
                    <AlertTriangle size={14} />
                    <span>
                      Projected: {formatCurrency(result.newTotal, currency)} (was{" "}
                      {formatCurrency(result.previousTotal, currency)})
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-ink">
                    {result.suggestions.map((s) => (
                      <li key={s.id}>
                        <span className="font-medium">{s.title}</span> — saves ~
                        {formatCurrency(s.estimatedSavings, currency)}
                      </li>
                    ))}
                  </ul>
                  {result.suggestions.length > 0 && (
                    <Button type="button" onClick={applyCheaperPlan} className="w-full">
                      Apply cheaper plan
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
