import { NextResponse } from "next/server";
import { validate as isUuid } from "uuid";
import { adjustItineraryForWeather, fetchTripWeather } from "@/lib/weather/open-meteo";
import { authorizeTrip } from "@/lib/auth/authorize-trip";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import type { Trip } from "@/types";

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`proxy:weather:${ip}`, 30, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      {
        status: rate.unavailable ? 503 : 429,
        headers: rate.unavailable ? undefined : { "Retry-After": String(rate.retryAfterSecs) },
      },
    );
  }

  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat") || "0");
  const lng = Number(searchParams.get("lng") || "0");
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  const datesParam = searchParams.get("dates") || "";
  const dates = datesParam ? datesParam.split(",").filter(Boolean).slice(0, 31) : [];

  const weather = await fetchTripWeather(lat, lng, dates);
  return NextResponse.json({ weather });
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`proxy:weather:post:${ip}`, 20, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      {
        status: rate.unavailable ? 503 : 429,
        headers: rate.unavailable ? undefined : { "Retry-After": String(rate.retryAfterSecs) },
      },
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
    const dates = trip.days.map((d) => d.date);
    const weather = await fetchTripWeather(trip.destLat || 0, trip.destLng || 0, dates);
    const { adjustedDays, changes } = adjustItineraryForWeather(
      trip.days,
      weather,
      trip.destination,
    );

    return NextResponse.json({ weather, adjustedDays, changes });
  } catch (err) {
    console.error("[POST /api/weather]", err);
    return NextResponse.json({ error: "Weather adjustment failed" }, { status: 500 });
  }
}
