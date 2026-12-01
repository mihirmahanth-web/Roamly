import type { Day } from "@/types";

export interface DayWeather {
  date: string;
  weatherCode: number;
  condition: string;
  iconKey: "sun" | "cloud" | "rain" | "snow" | "storm";
  tempMaxC: number;
  tempMinC: number;
  precipitationProb: number;
  isRainy: boolean;
  source: string;
  status: "live" | "estimated";
}

function describeWeatherCode(code: number): {
  condition: string;
  iconKey: DayWeather["iconKey"];
  isRainy: boolean;
} {
  if (code === 0) return { condition: "Clear sky", iconKey: "sun", isRainy: false };
  if (code <= 3) return { condition: "Partly cloudy", iconKey: "cloud", isRainy: false };
  if (code <= 48) return { condition: "Foggy", iconKey: "cloud", isRainy: false };
  if (code <= 67) return { condition: "Rain", iconKey: "rain", isRainy: true };
  if (code <= 77) return { condition: "Snow", iconKey: "snow", isRainy: true };
  if (code <= 82) return { condition: "Rain showers", iconKey: "rain", isRainy: true };
  return { condition: "Thunderstorm", iconKey: "storm", isRainy: true };
}

export async function fetchTripWeather(
  lat: number,
  lng: number,
  dates: string[],
): Promise<DayWeather[]> {
  if (!lat || !lng || dates.length === 0) {
    return dates.map((d) => ({
      date: d,
      weatherCode: 2,
      condition: "Partly cloudy (est.)",
      iconKey: "cloud",
      tempMaxC: 24,
      tempMinC: 16,
      precipitationProb: 15,
      isRainy: false,
      source: "Seasonal estimate",
      status: "estimated",
    }));
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=16`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(url, { signal: controller.signal, next: { revalidate: 3600 } });
    clearTimeout(timeout);

    if (!res.ok) throw new Error("Open-Meteo unavailable");
    const data = (await res.json()) as {
      daily?: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max: number[];
      };
    };

    const daily = data.daily;
    if (!daily || !Array.isArray(daily.time)) throw new Error("Invalid weather payload");

    return dates.map((d) => {
      const isoDay = d.slice(0, 10);
      const idx = daily.time.indexOf(isoDay);
      if (idx === -1) {
        return {
          date: d,
          weatherCode: 2,
          condition: "Seasonal average (out of 16-day window)",
          iconKey: "cloud",
          tempMaxC: 23,
          tempMinC: 15,
          precipitationProb: 20,
          isRainy: false,
          source: "Seasonal estimate",
          status: "estimated",
        };
      }

      const code = daily.weather_code[idx] ?? 2;
      const precip = daily.precipitation_probability_max[idx] ?? 0;
      const desc = describeWeatherCode(code);

      return {
        date: d,
        weatherCode: code,
        condition: desc.condition,
        iconKey: desc.iconKey,
        tempMaxC: Math.round(daily.temperature_2m_max[idx] ?? 22),
        tempMinC: Math.round(daily.temperature_2m_min[idx] ?? 14),
        precipitationProb: precip,
        isRainy: desc.isRainy || precip >= 50,
        source: "Open-Meteo",
        status: "live",
      };
    });
  } catch {
    return dates.map((d) => ({
      date: d,
      weatherCode: 2,
      condition: "Partly cloudy (est.)",
      iconKey: "cloud",
      tempMaxC: 24,
      tempMinC: 16,
      precipitationProb: 15,
      isRainy: false,
      source: "Seasonal estimate",
      status: "estimated",
    }));
  }
}

const OUTDOOR_KEYWORDS = [
  "park",
  "garden",
  "beach",
  "hike",
  "trail",
  "walk",
  "zoo",
  "botanical",
  "viewpoint",
  "lake",
  "outdoor",
  "hill",
];

/**
 * Adjust unpinned outdoor activities on rainy days to indoor-friendly alternatives
 * while preserving all user-pinned activities.
 */
export function adjustItineraryForWeather(
  days: Day[],
  weather: DayWeather[],
  destination: string,
): { adjustedDays: Day[]; changes: string[] } {
  const weatherByDate = new Map(weather.map((w) => [w.date.slice(0, 10), w]));
  const changes: string[] = [];

  const adjustedDays = days.map((day) => {
    const forecast = weatherByDate.get(day.date.slice(0, 10));
    if (!forecast || !forecast.isRainy) return day;

    const updatedActs = day.activities.map((act) => {
      const lower = `${act.name} ${act.description || ""}`.toLowerCase();
      const isOutdoor = OUTDOOR_KEYWORDS.some((kw) => lower.includes(kw));
      if (!isOutdoor) return act;

      if (act.isPinned) {
        changes.push(
          `Day ${day.dayNumber}: Kept pinned "${act.name}" despite ${forecast.condition} (${forecast.precipitationProb}% rain)`,
        );
        return {
          ...act,
          notes: `${act.notes ? `${act.notes} · ` : ""}Weather alert: ${forecast.condition} (${forecast.precipitationProb}% rain) — bring rain gear.`,
        };
      }

      changes.push(
        `Day ${day.dayNumber}: Swapped outdoor "${act.name}" to indoor museum/gallery alternative for ${forecast.condition}`,
      );
      return {
        ...act,
        name: `${destination} Indoor Cultural Museum (Rain Backup)`,
        description: `Indoor alternative replacing "${act.name}" due to ${forecast.condition} (${forecast.precipitationProb}% precipitation).`,
        notes: `Auto-adjusted for weather (${forecast.condition})`,
        lastUpdated: new Date().toISOString(),
      };
    });

    return { ...day, activities: updatedActs };
  });

  return { adjustedDays, changes };
}
