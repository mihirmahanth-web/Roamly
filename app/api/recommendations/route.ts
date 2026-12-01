import { NextResponse } from "next/server";
import { listTrips } from "@/lib/db/store";
import { getSessionUser } from "@/lib/auth/session";
import { learnFromTripHistory } from "@/lib/personalisation/learner";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    const trips = sessionUser
      ? await listTrips(sessionUser.userId, sessionUser.email)
      : [];
    const profile = learnFromTripHistory(trips);
    return NextResponse.json({ profile });
  } catch (err) {
    console.error("[GET /api/recommendations]", err);
    return NextResponse.json({ error: "Failed to compute recommendations" }, { status: 500 });
  }
}
