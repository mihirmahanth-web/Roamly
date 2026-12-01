import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { optimiseDayOrder } from "@/lib/scheduling/optimizer";
import { calculateCostBreakdown } from "@/lib/cost/calculator";
import {
  extractJsonObject,
  stripEmoji,
  validateAndMergeAssistantDays,
} from "@/lib/ai/validate";
import type { Trip } from "@/types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

export async function POST(req: Request) {
  try {
    const { trip, message } = (await req.json()) as { trip: Trip; message: string };
    if (!trip || !message?.trim()) {
      return NextResponse.json({ error: "Trip and message are required" }, { status: 400 });
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          reply:
            "AI assistant needs GEMINI_API_KEY configured in .env.local. You can still edit activities, pin stops, and re-optimise your route directly.",
        },
        { status: 200 },
      );
    }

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
"${message}"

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
