import { NextResponse } from "next/server";
import { optimiseForBudget } from "@/lib/cost/budget-optimiser";
import type { Trip } from "@/types";

export async function POST(req: Request) {
  try {
    const { trip, maxBudget } = (await req.json()) as { trip: Trip; maxBudget: number };
    if (!trip || typeof maxBudget !== "number" || maxBudget <= 0) {
      return NextResponse.json({ error: "Valid trip and positive maxBudget required" }, { status: 400 });
    }

    const result = optimiseForBudget(trip, maxBudget);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/trips/budget-optimise]", err);
    return NextResponse.json({ error: "Failed to optimise budget" }, { status: 500 });
  }
}
