import { NextResponse } from "next/server";
import { haversineMetres } from "@/lib/scheduling/optimizer";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";

export interface TransportOption {
  mode: "flight" | "train" | "bus";
  label: string;
  durationText: string;
  durationMins: number;
  departureExample: string;
  arrivalExample: string;
  estimatedPrice: number;
  currency: string;
  status: "estimated";
  source: string;
  lastUpdated: string;
  bookingPlatform: string;
  bookingUrl: string;
}

function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`proxy:transport:${ip}`, 40, 5 * 60 * 1000);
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
  const origin = (searchParams.get("origin") || "Origin").slice(0, 160);
  const destination = (searchParams.get("destination") || "Destination").slice(0, 160);
  const currency = (searchParams.get("currency") || "USD").slice(0, 3).toUpperCase();
  const oLat = Number(searchParams.get("oLat") || "0");
  const oLng = Number(searchParams.get("oLng") || "0");
  const dLat = Number(searchParams.get("dLat") || "0");
  const dLng = Number(searchParams.get("dLng") || "0");

  if (
    ![oLat, dLat].every((v) => Number.isFinite(v) && v >= -90 && v <= 90) ||
    ![oLng, dLng].every((v) => Number.isFinite(v) && v >= -180 && v <= 180)
  ) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  const distKm =
    oLat && dLat ? Math.max(80, Math.round(haversineMetres(oLat, oLng, dLat, dLng) / 1000)) : 650;

  const now = new Date().toISOString();
  const qOrigin = encodeURIComponent(origin);
  const qDest = encodeURIComponent(destination);

  const flightMins = Math.max(90, Math.round((distKm / 780) * 60 + 95));
  const trainMins = Math.max(60, Math.round((distKm / 145) * 60 + 25));
  const busMins = Math.max(90, Math.round((distKm / 75) * 60 + 30));

  const options: TransportOption[] = [
    {
      mode: "flight",
      label: "Flight",
      durationText: formatDuration(flightMins),
      durationMins: flightMins,
      departureExample: "08:30",
      arrivalExample: `${String((8 + Math.floor(flightMins / 60)) % 24).padStart(2, "0")}:${String(
        (30 + (flightMins % 60)) % 60,
      ).padStart(2, "0")}`,
      estimatedPrice: Math.round(90 + distKm * 0.14),
      currency,
      status: "estimated",
      source: "Distance-based fare model",
      lastUpdated: now,
      bookingPlatform: "Google Flights",
      bookingUrl: `https://www.google.com/travel/flights?q=Flights+from+${qOrigin}+to+${qDest}`,
    },
    {
      mode: "train",
      label: "Train",
      durationText: formatDuration(trainMins),
      durationMins: trainMins,
      departureExample: "09:15",
      arrivalExample: `${String((9 + Math.floor(trainMins / 60)) % 24).padStart(2, "0")}:${String(
        (15 + (trainMins % 60)) % 60,
      ).padStart(2, "0")}`,
      estimatedPrice: Math.round(28 + distKm * 0.08),
      currency,
      status: "estimated",
      source: "Rail distance model",
      lastUpdated: now,
      bookingPlatform: "Rome2Rio / Rail",
      bookingUrl: `https://www.rome2rio.com/map/${qOrigin}/${qDest}`,
    },
    {
      mode: "bus",
      label: "Bus / Coach",
      durationText: formatDuration(busMins),
      durationMins: busMins,
      departureExample: "07:45",
      arrivalExample: `${String((7 + Math.floor(busMins / 60)) % 24).padStart(2, "0")}:${String(
        (45 + (busMins % 60)) % 60,
      ).padStart(2, "0")}`,
      estimatedPrice: Math.round(15 + distKm * 0.045),
      currency,
      status: "estimated",
      source: "Coach distance model",
      lastUpdated: now,
      bookingPlatform: "FlixBus / Rome2Rio",
      bookingUrl: `https://www.rome2rio.com/map/${qOrigin}/${qDest}`,
    },
  ];

  return NextResponse.json({ origin, destination, distKm, options });
}
