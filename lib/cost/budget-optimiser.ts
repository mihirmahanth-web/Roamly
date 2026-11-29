import { calculateCostBreakdown } from "./calculator.ts";
import type { CostBreakdown, TravelPreferences, Trip } from "@/types";

export interface BudgetSuggestion {
  id: string;
  title: string;
  detail: string;
  estimatedSavings: number;
}

export interface BudgetOptimisationResult {
  withinBudget: boolean;
  targetBudget: number;
  previousTotal: number;
  newTotal: number;
  suggestions: BudgetSuggestion[];
  updatedPreferences: TravelPreferences;
  updatedCostBreakdown: CostBreakdown;
}

export function optimiseForBudget(trip: Trip, targetBudget: number): BudgetOptimisationResult {
  const currentBreakdown =
    trip.costBreakdown ||
    calculateCostBreakdown(trip.days || [], {
      budget: trip.budget,
      currency: trip.currency,
      numTravelers: trip.numTravelers,
      preferences: trip.preferences,
    });

  const prefs: TravelPreferences = {
    interests: trip.preferences?.interests || [],
    travelStyle: trip.preferences?.travelStyle || "moderate",
    activityPace: trip.preferences?.activityPace || "moderate",
    foodPreferences: trip.preferences?.foodPreferences || [],
    accommodationType: trip.preferences?.accommodationType || "hotel",
    preferredTransport: trip.preferences?.preferredTransport || "mixed",
    accessibilityNeeds: trip.preferences?.accessibilityNeeds || [],
    sightseeingDuration: trip.preferences?.sightseeingDuration || "full-day",
    maxDailySpend: trip.preferences?.maxDailySpend,
  };

  if (currentBreakdown.total <= targetBudget) {
    return {
      withinBudget: true,
      targetBudget,
      previousTotal: currentBreakdown.total,
      newTotal: currentBreakdown.total,
      suggestions: [],
      updatedPreferences: prefs,
      updatedCostBreakdown: currentBreakdown,
    };
  }

  const suggestions: BudgetSuggestion[] = [];
  const nextPrefs: TravelPreferences = { ...prefs };

  // 1. Accommodation downgrade
  if (prefs.accommodationType === "resort" || prefs.accommodationType === "hotel") {
    const targetAcc = prefs.accommodationType === "resort" ? "hotel" : "guesthouse";
    const testPrefs = { ...nextPrefs, accommodationType: targetAcc };
    const testBreakdown = calculateCostBreakdown(trip.days || [], {
      budget: targetBudget,
      currency: trip.currency,
      numTravelers: trip.numTravelers,
      preferences: testPrefs,
    });
    const savings = Math.max(0, currentBreakdown.accommodation - testBreakdown.accommodation);
    if (savings > 0) {
      nextPrefs.accommodationType = targetAcc;
      suggestions.push({
        id: "acc-downgrade",
        title: `Switch accommodation to ${targetAcc}`,
        detail: `Replaces ${prefs.accommodationType} tier with ${targetAcc} options`,
        estimatedSavings: savings,
      });
    }
  }

  // 2. Travel style & food/transport tier
  if (prefs.travelStyle === "luxury" || prefs.travelStyle === "moderate") {
    const targetStyle = prefs.travelStyle === "luxury" ? "moderate" : "budget";
    const before = calculateCostBreakdown(trip.days || [], {
      budget: targetBudget,
      currency: trip.currency,
      numTravelers: trip.numTravelers,
      preferences: nextPrefs,
    });
    const testPrefs = { ...nextPrefs, travelStyle: targetStyle };
    const after = calculateCostBreakdown(trip.days || [], {
      budget: targetBudget,
      currency: trip.currency,
      numTravelers: trip.numTravelers,
      preferences: testPrefs,
    });
    const savings = Math.max(0, before.total - after.total);
    if (savings > 0) {
      nextPrefs.travelStyle = targetStyle;
      suggestions.push({
        id: "style-downgrade",
        title: `Adjust travel style to ${targetStyle}`,
        detail: `Uses ${targetStyle} transport & dining estimates`,
        estimatedSavings: savings,
      });
    }
  }

  // 3. Public transit preference
  if (prefs.preferredTransport === "taxi" || prefs.preferredTransport === "rental-car") {
    nextPrefs.preferredTransport = "public";
    suggestions.push({
      id: "transport-public",
      title: "Switch local transport to public transit",
      detail: "Prefer metro/bus/train over taxis or rental cars",
      estimatedSavings: Math.round(currentBreakdown.localTravel * 0.4),
    });
  }

  const updatedCostBreakdown = calculateCostBreakdown(trip.days || [], {
    budget: targetBudget,
    currency: trip.currency,
    numTravelers: trip.numTravelers,
    preferences: nextPrefs,
  });

  return {
    withinBudget: updatedCostBreakdown.total <= targetBudget,
    targetBudget,
    previousTotal: currentBreakdown.total,
    newTotal: updatedCostBreakdown.total,
    suggestions,
    updatedPreferences: nextPrefs,
    updatedCostBreakdown,
  };
}
