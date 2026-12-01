import { NextResponse } from "next/server";
import { z } from "zod";
import { generateItinerary } from "@/lib/ai/gemini";
import { optimiseDayOrder } from "@/lib/scheduling/optimizer";
import { calculateCostBreakdown } from "@/lib/cost/calculator";
import { countDays } from "@/lib/utils";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import type { Day, Trip } from "@/types";

const GenerateSchema = z.object({
  origin: z.string().trim().min(2).max(160),
  destination: z.string().trim().min(2).max(160),
  startDate: z.string().min(4).max(64),
  endDate: z.string().min(4).max(64),
  budget: z.number().finite().positive().max(10_000_000),
  currency: z.string().regex(/^[A-Z]{3}$/).default("USD"),
  numTravelers: z.number().int().min(1).max(50).default(1),
  preferences: z.record(z.string(), z.unknown()).default({}),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`ai:generate:${ip}`, 15, 15 * 60 * 1000);
  if (rate.unavailable) {
    return NextResponse.json({ error: "Service temporarily unavailable" }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rate.retryAfterSecs}s.` },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSecs) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = GenerateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid trip generation parameters" }, { status: 400 });
  }

  try {
    const input = parsed.data;
    const numDays = countDays(input.startDate, input.endDate);
    if (Number.isNaN(numDays) || numDays < 1 || numDays > 30) {
      return NextResponse.json(
        { error: "Trip must be between 1 and 30 days" },
        { status: 400 },
      );
    }

    let days: Day[] = await generateItinerary({
      ...input,
      numDays,
      prefs: input.preferences as never,
    });

    days = await Promise.all(
      days.map(async (day) => ({
        ...day,
        activities: await optimiseDayOrder(day),
      })),
    );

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
    return NextResponse.json({ error: "Failed to generate itinerary" }, { status: 500 });
  }
}
