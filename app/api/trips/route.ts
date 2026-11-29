import { NextResponse } from "next/server";
import { listTrips, saveTrip } from "@/lib/db/store";
import { getSessionUser } from "@/lib/auth/session";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ trips: [] });
    }

    const trips = await listTrips(sessionUser.userId);
    return NextResponse.json({ trips });
  } catch (err) {
    console.error("[GET /api/trips]", err);
    return NextResponse.json({ error: "Failed to load trips" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sessionUser = await getSessionUser();

    const trip = await saveTrip({
      ...body,
      userId: sessionUser?.userId,
    });
    return NextResponse.json({ trip }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/trips]", err);
    return NextResponse.json({ error: "Failed to save trip" }, { status: 500 });
  }
}
