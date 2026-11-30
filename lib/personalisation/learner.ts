import type { TravelPreferences, Trip } from "@/types";

export interface LearnedProfile {
  tripCount: number;
  topInterests: string[];
  preferredTravelStyle: TravelPreferences["travelStyle"];
  preferredAccommodation: TravelPreferences["accommodationType"];
  preferredTransport: TravelPreferences["preferredTransport"];
  averageDailyBudget: number;
  suggestedDestinations: Array<{ destination: string; reason: string }>;
}

const DESTINATION_CATALOG: Array<{ destination: string; tags: string[]; reason: string }> = [
  { destination: "Kyoto, Japan", tags: ["culture", "history", "food", "art"], reason: "Rich temples, food markets & walkable heritage" },
  { destination: "Lisbon, Portugal", tags: ["food", "culture", "beaches", "nightlife"], reason: "Great value European city with coastal day trips" },
  { destination: "Ooty, India", tags: ["nature", "wellness", "adventure"], reason: "Cool hill-station trails & tea estates" },
  { destination: "Barcelona, Spain", tags: ["art", "food", "beaches", "nightlife"], reason: "Architecture, tapas & Mediterranean coastline" },
  { destination: "Queenstown, New Zealand", tags: ["adventure", "nature"], reason: "Scenic lakes, hiking & outdoor sports" },
];

function mostFrequent<T extends string>(items: T[], fallback: T): T {
  if (items.length === 0) return fallback;
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) || 0) + 1);
  let best = fallback;
  let max = 0;
  for (const [k, v] of counts.entries()) {
    if (v > max) {
      max = v;
      best = k;
    }
  }
  return best;
}

/**
 * Learn user travel preferences and budget habits from past trips.
 */
export function learnFromTripHistory(trips: Trip[]): LearnedProfile {
  if (trips.length === 0) {
    return {
      tripCount: 0,
      topInterests: ["culture", "food"],
      preferredTravelStyle: "moderate",
      preferredAccommodation: "hotel",
      preferredTransport: "mixed",
      averageDailyBudget: 150,
      suggestedDestinations: DESTINATION_CATALOG.slice(0, 3).map((d) => ({
        destination: d.destination,
        reason: d.reason,
      })),
    };
  }

  const interestCounts = new Map<string, number>();
  const styles: string[] = [];
  const accommodations: string[] = [];
  const transports: string[] = [];
  const visited = new Set(trips.map((t) => t.destination.toLowerCase()));
  let totalDailyBudget = 0;

  for (const t of trips) {
    const p = t.preferences;
    for (const interest of p?.interests || []) {
      interestCounts.set(interest, (interestCounts.get(interest) || 0) + 1);
    }
    if (p?.travelStyle) styles.push(p.travelStyle);
    if (p?.accommodationType) accommodations.push(p.accommodationType);
    if (p?.preferredTransport) transports.push(p.preferredTransport);

    const days = Math.max(1, t.days?.length || 3);
    totalDailyBudget += (t.budget || 0) / days;
  }

  const topInterests = Array.from(interestCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([k]) => k);

  const interestSet = new Set(topInterests);
  const suggestedDestinations = DESTINATION_CATALOG.filter(
    (d) => !visited.has(d.destination.toLowerCase()),
  )
    .map((d) => ({
      destination: d.destination,
      reason: d.reason,
      score: d.tags.filter((tag) => interestSet.has(tag)).length,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ destination, reason }) => ({ destination, reason }));

  return {
    tripCount: trips.length,
    topInterests: topInterests.length > 0 ? topInterests : ["culture", "food"],
    preferredTravelStyle: mostFrequent(styles, "moderate") as TravelPreferences["travelStyle"],
    preferredAccommodation: mostFrequent(
      accommodations,
      "hotel",
    ) as TravelPreferences["accommodationType"],
    preferredTransport: mostFrequent(
      transports,
      "mixed",
    ) as TravelPreferences["preferredTransport"],
    averageDailyBudget: Math.round(totalDailyBudget / trips.length),
    suggestedDestinations,
  };
}
