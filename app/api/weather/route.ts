import { NextResponse } from "next/server";
import { adjustItineraryForWeather, fetchTripWeather } from "@/lib/weather/open-meteo";
import type { Trip } from "@/types";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") || "0");
  const lng = parseFloat(searchParams.get("lng") || "0");
  const datesParam = searchParams.get("dates") || "";
  const dates = datesParam ? datesParam.split(",").filter(Boolean) : [];

  const weather = await fetchTripWeather(lat, lng, dates);
  return NextResponse.json({ weather });
}

export async function POST(req: Request) {
  try {
    const trip = (await req.json()) as Trip;
    if (!trip || !Array.isArray(trip.days)) {
      return NextResponse.json({ error: "Invalid trip payload" }, { status: 400 });
    }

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
