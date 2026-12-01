import { NextResponse } from "next/server";
import { validate as isUuid } from "uuid";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { optimiseDayOrder } from "@/lib/scheduling/optimizer";
import { calculateCostBreakdown } from "@/lib/cost/calculator";
import { authorizeTrip } from "@/lib/auth/authorize-trip";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import {
  extractJsonObject,
  stripEmoji,
  validateAndMergeAssistantDays,
} from "@/lib/ai/validate";
import type { Trip } from "@/types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`ai:chat:${ip}`, 20, 15 * 60 * 1000);
  if (rate.unavailable) {
    return NextResponse.json({ error: "Service temporarily unavailable" }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rate.retryAfterSecs}s.` },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSecs) } },
    );
  }

  let body: { trip?: Trip; message?: string };
  try {
    body = (await req.json()) as { trip?: Trip; message?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { trip, message } = body;
  if (
    !trip ||
    !Array.isArray(trip.days) ||
    trip.days.length > 31 ||
    typeof message !== "string" ||
    !message.trim() ||
    message.trim().length > 1000
  ) {
    return NextResponse.json(
      { error: "Valid trip (max 31 days) and message (max 1000 chars) are required" },
      { status: 400 },
    );
  }

  if (trip.id && isUuid(trip.id)) {
    const auth = await authorizeTrip(trip.id, "edit_itinerary");
    if (!auth.ok) return auth.response;
  }

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      {
        reply:
          "AI assistant needs GEMINI_API_KEY configured. You can still edit activities, pin stops, and re-optimise your route directly.",
      },
      { status: 200 },
    );
  }

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.8-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.5,
      },
    });

    const prompt = `You are Roamly's AI travel assistant. The user is viewing their trip and wants help or wants to modify their itinerary.

TRIP:
- Destination: ${trip.destination}
- Dates: ${trip.startDate} to ${trip.endDate}
- Budget: ${trip.currency} ${trip.budget} for ${trip.numTravelers} traveler(s)
- Current days JSON: ${JSON.stringify(trip.days)}

USER REQUEST:
"${message.trim()}"

INSTRUCTIONS:
1. If the user asks a question (tips, packing, cheaper alternatives), answer concisely in "reply" and set "modified": false.
2. If the user asks to modify the itinerary (add, remove, swap, make cheaper, adjust pace), preserve all activities with "isPinned": true, update the days array, set "modified": true, and explain what you changed in "reply".
3. Do not use emoji anywhere in your response.

Respond ONLY with valid JSON:
{
  "reply": "Friendly, concise response",
  "modified": false,
  "days": []
}`;

    const result = await model.generateContent(prompt);
    const parsed = extractJsonObject(result.response.text()) as {
      reply?: string;
      modified?: boolean;
      days?: unknown[];
    };

    if (parsed.modified && Array.isArray(parsed.days) && parsed.days.length > 0) {
      const validatedDays = validateAndMergeAssistantDays(
        trip.days || [],
        parsed.days,
        trip.currency,
      );

      const optimisedDays = await Promise.all(
        validatedDays.map(async (day) => ({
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

      return NextResponse.json({
        reply: stripEmoji(parsed.reply || "Updated your itinerary."),
        days: optimisedDays,
        costBreakdown,
      });
    }

    return NextResponse.json({
      reply: stripEmoji(parsed.reply || "Here to help! Let me know what you'd like to adjust."),
    });
  } catch (err) {
    console.error("[POST /api/trips/chat]", err);
    return NextResponse.json({ error: "Assistant failed to respond" }, { status: 500 });
  }
}
