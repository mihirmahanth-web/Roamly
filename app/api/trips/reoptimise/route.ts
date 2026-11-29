import { NextResponse } from "next/server";
import { optimiseDayOrder } from "@/lib/scheduling/optimizer";
import { calculateCostBreakdown } from "@/lib/cost/calculator";
import type { Day, Trip } from "@/types";

export async function POST(req: Request) {
  try {
    const trip = (await req.json()) as Trip;
    if (!trip || !Array.isArray(trip.days)) {
      return NextResponse.json({ error: "Invalid trip payload" }, { status: 400 });
    }

    const optimisedDays: Day[] = await Promise.all(
      trip.days.map(async (day) => ({
        ...day,
        activities: await optimiseDayOrder(day),
      })),
    );

    const costBreakdown = calculateCostBreakdown(optimisedDays, {
      budget: trip.budget,
      currency: trip.currency,
      numTravelers: trip.numTravelers,
      preferences: trip.preferences,
    });

    return NextResponse.json({ days: optimisedDays, costBreakdown });
  } catch (err) {
    console.error("[POST /api/trips/reoptimise]", err);
    return NextResponse.json({ error: "Failed to re-optimise itinerary" }, { status: 500 });
  }
}
