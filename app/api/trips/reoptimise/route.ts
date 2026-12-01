import { NextResponse } from "next/server";
import { validate as isUuid } from "uuid";
import { optimiseDayOrder } from "@/lib/scheduling/optimizer";
import { calculateCostBreakdown } from "@/lib/cost/calculator";
import { authorizeTrip } from "@/lib/auth/authorize-trip";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import type { Day, Trip } from "@/types";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`route:reoptimise:${ip}`, 30, 15 * 60 * 1000);
  if (rate.unavailable) {
    return NextResponse.json({ error: "Service temporarily unavailable" }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSecs) } },
    );
  }

  let trip: Trip;
  try {
    trip = (await req.json()) as Trip;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!trip || !Array.isArray(trip.days) || trip.days.length > 31) {
    return NextResponse.json({ error: "Invalid trip payload" }, { status: 400 });
  }

  if (trip.id && isUuid(trip.id)) {
    const auth = await authorizeTrip(trip.id, "edit_itinerary");
    if (!auth.ok) return auth.response;
  }

  try {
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
