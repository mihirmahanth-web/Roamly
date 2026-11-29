import type { Day, CostBreakdown, TravelPreferences, Trip } from "@/types";

/** 
 * Deterministically calculate trip cost from itinerary data.
 * All amounts in the trip's base currency.
 */
export function calculateCostBreakdown(
  days: Day[],
  trip: Pick<Trip, "budget" | "currency" | "numTravelers" | "preferences">,
): CostBreakdown {
  const prefs = trip.preferences as Partial<TravelPreferences>;
  const travelers = trip.numTravelers || 1;
  const numDays = days.length;

  let transport = 0;
  let accommodation = 0;
  let localTravel = 0;
  let sightseeing = 0;
  let food = 0;

  for (const day of days) {
    for (const act of day.activities) {
      const cost = (act.cost || 0) * travelers;
      switch (act.type) {
        case "transport":
          transport += cost;
          break;
        case "hotel":
          accommodation += cost;
          break;
        case "restaurant":
          food += cost;
          break;
        case "attraction":
          sightseeing += cost;
          break;
        default:
          localTravel += cost;
      }
    }
  }

  // If no transport found, estimate from travel style
  if (transport === 0) {
    const perPersonFlight = estimateFlightCost(prefs.travelStyle || "moderate");
    transport = perPersonFlight * travelers;
  }

  // If no accommodation found, estimate from accommodation type
  if (accommodation === 0) {
    const perNight = estimateAccommodationCost(prefs.accommodationType || "hotel", prefs.travelStyle || "moderate");
    accommodation = perNight * numDays * travelers;
  }

  // If food is very low, fill with estimate
  const minDailyFood = estimateDailyFood(prefs.travelStyle || "moderate");
  if (food < minDailyFood * numDays) {
    food = minDailyFood * numDays * travelers;
  }

  // Local travel estimate if missing
  if (localTravel === 0) {
    localTravel = 15 * numDays * travelers;
  }

  const subtotal = transport + accommodation + localTravel + sightseeing + food;
  const contingency = Math.round(subtotal * 0.1);
  const total = subtotal + contingency;

  return {
    id: "",
    tripId: "",
    transport: Math.round(transport),
    accommodation: Math.round(accommodation),
    localTravel: Math.round(localTravel),
    sightseeing: Math.round(sightseeing),
    food: Math.round(food),
    contingency,
    total,
    currency: trip.currency,
    calculatedAt: new Date().toISOString(),
  };
}

function estimateFlightCost(style: string): number {
  const map: Record<string, number> = {
    budget: 150,
    backpacker: 120,
    moderate: 350,
    luxury: 1200,
  };
  return map[style] ?? 350;
}

function estimateAccommodationCost(type: string, style: string): number {
  const base: Record<string, number> = {
    hostel: 25,
    guesthouse: 40,
    airbnb: 60,
    hotel: 90,
    resort: 200,
  };
  const multiplier: Record<string, number> = {
    budget: 0.6,
    backpacker: 0.5,
    moderate: 1,
    luxury: 2.5,
  };
  return (base[type] ?? 90) * (multiplier[style] ?? 1);
}

function estimateDailyFood(style: string): number {
  const map: Record<string, number> = {
    budget: 20,
    backpacker: 15,
    moderate: 50,
    luxury: 150,
  };
  return map[style] ?? 50;
}
