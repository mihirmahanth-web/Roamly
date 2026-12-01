import { NextResponse } from "next/server";
import { geocodePlace, reverseGeocode } from "@/lib/geocoding/nominatim";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`proxy:geocode:${ip}`, 60, 5 * 60 * 1000);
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
  const q = searchParams.get("q");
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");

  if (latParam !== null && lngParam !== null) {
    const lat = Number(latParam);
    const lng = Number(lngParam);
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
    try {
      const place = await reverseGeocode(lat, lng);
      return NextResponse.json({ place });
    } catch {
      return NextResponse.json({ place: null });
    }
  }

  if (!q || q.trim().length < 2 || q.trim().length > 160) {
    return NextResponse.json({ results: [] });
  }

  try {
    const results = await geocodePlace(q.trim());
    return NextResponse.json(
      { results },
      { headers: { "Cache-Control": "public, max-age=86400" } },
    );
  } catch {
    return NextResponse.json({ results: [] }, { status: 200 });
  }
}
