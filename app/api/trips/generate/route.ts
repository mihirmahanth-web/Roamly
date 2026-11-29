import { NextResponse } from "next/server";
import { z } from "zod";
import { generateItinerary } from "@/lib/ai/gemini";
import { optimiseDayOrder } from "@/lib/scheduling/optimizer";
import { calculateCostBreakdown } from "@/lib/cost/calculator";
import { countDays } from "@/lib/utils";
import type { Day, Trip } from "@/types";

const GenerateSchema = z.object({
  origin: z.string().min(2),
  destination: z.string().min(2),
  startDate: z.string(),
  endDate: z.string(),
  budget: z.number().positive(),
  currency: z.string().default("USD"),
  numTravelers: z.number().int().positive().default(1),
  preferences: z.record(z.unknown()).default({}),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const input = GenerateSchema.parse(body);

    const numDays = countDays(input.startDate, input.endDate);
    if (numDays < 1 || numDays > 30) {
      return NextResponse.json(
        { error: "Trip must be between 1 and 30 days" },
        { status: 400 },
      );
    }

    // 1. AI generates raw itinerary
    let days: Day[] = await generateItinerary({
      ...input,
      numDays,
      prefs: input.preferences as never,
    });

    // 2. Deterministic optimisation: order each day's activities by proximity & validate hours
    days = await Promise.all(
      days.map(async (day) => ({
        ...day,
        activities: await optimiseDayOrder(day),
      })),
    );

    // 3. Calculate cost breakdown
    const tripMeta: Pick<Trip, "budget" | "currency" | "numTravelers" | "preferences"> = {
      budget: input.budget,
      currency: input.currency,
      numTravelers: input.numTravelers,
      preferences: input.preferences as never,
    };
    const costBreakdown = calculateCostBreakdown(days, tripMeta);

    return NextResponse.json({ days, costBreakdown }, { status: 200 });
  } catch (err: unknown) {
    console.error("[/api/trips/generate]", err);
    const message = err instanceof Error ? err.message : "Failed to generate itinerary";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
