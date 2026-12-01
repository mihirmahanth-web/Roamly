import { NextResponse } from "next/server";
import { validate as isUuid } from "uuid";
import { optimiseForBudget } from "@/lib/cost/budget-optimiser";
import { authorizeTrip } from "@/lib/auth/authorize-trip";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import type { Trip } from "@/types";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`budget:optimise:${ip}`, 30, 15 * 60 * 1000);
  if (rate.unavailable) {
    return NextResponse.json({ error: "Service temporarily unavailable" }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSecs) } },
    );
  }

  let body: { trip?: Trip; maxBudget?: number };
  try {
    body = (await req.json()) as { trip?: Trip; maxBudget?: number };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { trip, maxBudget } = body;
  if (
    !trip ||
    !Array.isArray(trip.days) ||
    trip.days.length > 31 ||
    typeof maxBudget !== "number" ||
    !Number.isFinite(maxBudget) ||
    maxBudget <= 0 ||
    maxBudget > 10_000_000
  ) {
    return NextResponse.json(
      { error: "Valid trip (max 31 days) and positive maxBudget required" },
      { status: 400 },
    );
  }

  if (trip.id && isUuid(trip.id)) {
    const auth = await authorizeTrip(trip.id, "view");
    if (!auth.ok) return auth.response;
  }

  try {
    const result = optimiseForBudget(trip, maxBudget);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/trips/budget-optimise]", err);
    return NextResponse.json({ error: "Failed to optimise budget" }, { status: 500 });
  }
}
