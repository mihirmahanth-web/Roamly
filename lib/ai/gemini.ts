import { GoogleGenerativeAI } from "@google/generative-ai";
import type { TripCreateInput, Day, TravelPreferences } from "@/types";
import {
  extractJsonObject,
  sanitizeActivityType,
  sanitizeCostStatus,
  stripEmoji,
} from "./validate";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
async function generateWithRetry(
  model: ReturnType<typeof genAI.getGenerativeModel>,
  prompt: string,
  maxAttempts = 3,
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await model.generateContent(prompt);
    } catch (error: unknown) {
      const err = error as { status?: number; message?: string };

      const status = err.status;
      const retryable = [429, 500, 502, 503, 504].includes(status ?? 0);

      if (!retryable || attempt === maxAttempts) {
        throw error;
      }

      const delay = Math.min(1000 * 2 ** (attempt - 1), 4000);
      const jitter = Math.floor(Math.random() * 500);

      console.warn(
        `[Gemini] Attempt ${attempt} failed (${status}). Retrying...`,
      );

      await new Promise(resolve =>
        setTimeout(resolve, delay + jitter),
      );
    }
  }

  throw new Error("Gemini generation failed after retries");
}

export interface GenerateItineraryInput extends TripCreateInput {
  numDays: number;
  prefs: Partial<TravelPreferences>;
}

export async function generateItinerary(input: GenerateItineraryInput): Promise<Day[]> {
  const model = genAI.getGenerativeModel({
    model: "gemini-3.8-flash",
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.7,
    },
  });

  const { origin, destination, startDate, endDate, budget, currency, numTravelers, prefs, numDays } = input;

  const prompt = buildPrompt({
    origin,
    destination,
    startDate,
    endDate,
    budget,
    currency,
    numTravelers,
    prefs,
    numDays,
  });

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables");
  }

  const result = await generateWithRetry(model, prompt);
  const text = result.response.text();

  try {
    const parsed = extractJsonObject(text) as { days?: unknown[] };
    return normalizeAIOutput(parsed, startDate, currency);
  } catch {
    throw new Error("AI returned invalid JSON for itinerary");
  }
}

function buildPrompt(input: {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  currency: string;
  numTravelers: number;
  prefs: Partial<TravelPreferences>;
  numDays: number;
}): string {
  const { origin, destination, startDate, endDate, budget, currency, numTravelers, prefs, numDays } = input;

  const interests = prefs.interests?.join(", ") || "general sightseeing";
  const style = prefs.travelStyle || "moderate";
  const pace = prefs.activityPace || "moderate";
  const food = prefs.foodPreferences?.join(", ") || "local cuisine";
  const accommodation = prefs.accommodationType || "hotel";
  const transport = prefs.preferredTransport || "mixed";
  const accessibility = prefs.accessibilityNeeds?.join(", ") || "none";

  return `You are an expert travel planner. Generate a realistic, budget-aware travel itinerary.

TRIP DETAILS:
- Origin: ${origin}
- Destination: ${destination}
- Dates: ${startDate} to ${endDate} (${numDays} days)
- Budget: ${currency} ${budget} total for ${numTravelers} traveler(s)
- Travel style: ${style}
- Interests: ${interests}
- Activity pace: ${pace}
- Food preferences: ${food}
- Accommodation: ${accommodation}
- Transport preference: ${transport}
- Accessibility needs: ${accessibility}

INSTRUCTIONS:
1. Create ${numDays} days of activities. Each day should have 3-6 activities depending on pace.
2. For each activity, provide realistic cost estimates in ${currency}.
3. Include a mix of: main attractions, local restaurants, any travel between areas.
4. Consider: opening hours, travel time between locations, meal times.
5. Flag any activity that might have scheduling conflicts.
6. Each activity must have lat/lng coordinates for mapping.
7. Mark cost estimates as "estimated" (AI estimate) or "live" only if you are very confident.
8. Do not use emoji anywhere in your response.

Respond ONLY with valid JSON in this exact format:
{
  "days": [
    {
      "dayNumber": 1,
      "date": "${startDate}",
      "activities": [
        {
          "name": "Activity Name",
          "type": "attraction|restaurant|hotel|transport|other",
          "description": "Brief description",
          "address": "Full address",
          "lat": 0.000,
          "lng": 0.000,
          "startTime": "09:00",
          "endTime": "11:00",
          "durationMins": 120,
          "cost": 15,
          "costStatus": "estimated",
          "costSource": "AI estimate",
          "openingHours": {"mon": "09:00-18:00", "tue": "09:00-18:00"},
          "hasConflict": false,
          "conflictMessage": null,
          "externalUrl": null,
          "rating": 4.5,
          "notes": "Tips or warnings"
        }
      ]
    }
  ]
}`;
}

function normalizeAIOutput(parsed: { days?: unknown[] }, startDate: string, currency = "USD"): Day[] {
  if (!parsed.days || !Array.isArray(parsed.days)) {
    throw new Error("Invalid AI output structure");
  }

  return (parsed.days as Array<Record<string, unknown>>).map((day, idx) => {
    const dateObj = new Date(startDate);
    dateObj.setDate(dateObj.getDate() + idx);

    return {
      id: `day-${idx + 1}`,
      tripId: "",
      dayNumber: idx + 1,
      date: dateObj.toISOString(),
      notes: stripEmoji((day.notes as string) || ""),
      activities: Array.isArray(day.activities)
        ? (day.activities as Array<Record<string, unknown>>).map((act, actIdx) => ({
            id: `act-${idx + 1}-${actIdx + 1}`,
            dayId: `day-${idx + 1}`,
            name: stripEmoji((act.name as string) || "Unknown Activity"),
            type: sanitizeActivityType(act.type),
            description: stripEmoji((act.description as string) || ""),
            address: stripEmoji((act.address as string) || ""),
            lat: typeof act.lat === "number" && Number.isFinite(act.lat) ? act.lat : undefined,
            lng: typeof act.lng === "number" && Number.isFinite(act.lng) ? act.lng : undefined,
            startTime: (act.startTime as string) || undefined,
            endTime: (act.endTime as string) || undefined,
            durationMins:
              typeof act.durationMins === "number" && Number.isFinite(act.durationMins)
                ? Math.max(15, Math.min(720, Math.round(act.durationMins)))
                : 60,
            cost: typeof act.cost === "number" && Number.isFinite(act.cost) && act.cost >= 0 ? act.cost : 0,
            costCurrency: currency,
            costStatus: sanitizeCostStatus(act.costStatus),
            costSource: (act.costSource as string) || "AI estimate",
            lastUpdated: new Date().toISOString(),
            openingHours: (act.openingHours as Record<string, string>) || {},
            hasConflict: (act.hasConflict as boolean) || false,
            conflictMessage: (act.conflictMessage as string) || undefined,
            isPinned: false,
            externalUrl: (act.externalUrl as string) || undefined,
            rating: (act.rating as number) || undefined,
            sortOrder: actIdx,
            notes: stripEmoji((act.notes as string) || ""),
          }))
        : [],
    };
  });
}
