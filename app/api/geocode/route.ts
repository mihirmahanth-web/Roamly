import { NextResponse } from "next/server";
import { geocodePlace, reverseGeocode } from "@/lib/geocoding/nominatim";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q");
  const lat = searchParams.get("lat");
  const lng = searchParams.get("lng");

  if (lat && lng) {
    try {
      const place = await reverseGeocode(parseFloat(lat), parseFloat(lng));
      return NextResponse.json({ place });
    } catch {
      return NextResponse.json({ place: null });
    }
  }

  if (!q || q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const results = await geocodePlace(q);
    return NextResponse.json({ results }, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch {
    return NextResponse.json({ results: [] }, { status: 200 });
  }
}
