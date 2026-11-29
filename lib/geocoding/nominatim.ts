interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address: {
    country?: string;
    country_code?: string;
  };
}

export interface GeocodedPlace {
  name: string;
  displayName: string;
  lat: number;
  lng: number;
  country?: string;
  countryCode?: string;
}

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";

export async function geocodePlace(query: string): Promise<GeocodedPlace[]> {
  const url = `${NOMINATIM_BASE}/search?q=${encodeURIComponent(query)}&format=json&limit=5&addressdetails=1`;

  const res = await fetch(url, {
    headers: { "User-Agent": "Roamly/1.0 (travel planning app)" },
    next: { revalidate: 86400 },
  });

  if (!res.ok) throw new Error("Geocoding failed");

  const results: NominatimResult[] = await res.json();

  return results.map((r) => ({
    name: r.display_name.split(",")[0].trim(),
    displayName: r.display_name,
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
    country: r.address?.country,
    countryCode: r.address?.country_code?.toUpperCase(),
  }));
}

export async function reverseGeocode(lat: number, lng: number): Promise<GeocodedPlace | null> {
  const url = `${NOMINATIM_BASE}/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`;

  const res = await fetch(url, {
    headers: { "User-Agent": "Roamly/1.0 (travel planning app)" },
    next: { revalidate: 86400 },
  });

  if (!res.ok) return null;

  const r: NominatimResult & { name?: string } = await res.json();

  return {
    name: r.name || r.display_name.split(",")[0].trim(),
    displayName: r.display_name,
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
    country: r.address?.country,
    countryCode: r.address?.country_code?.toUpperCase(),
  };
}
