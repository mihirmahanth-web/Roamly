import { NextResponse } from "next/server";
import { deleteTrip, getTripById, saveTrip } from "@/lib/db/store";
import { getSessionUser } from "@/lib/auth/session";

async function authorizeTrip(id: string) {
  const trip = await getTripById(id);
  if (!trip) {
    return { error: NextResponse.json({ error: "Trip not found" }, { status: 404 }) };
  }
  if (trip.userId) {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return { error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
    }
    if (sessionUser.userId !== trip.userId) {
      return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
    }
  }
  return { trip };
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id);
    if (auth.error) return auth.error;
    return NextResponse.json({ trip: auth.trip });
  } catch (err) {
    console.error("[GET /api/trips/[id]]", err);
    return NextResponse.json({ error: "Failed to fetch trip" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id);
    if (auth.error) return auth.error;

    const body = await req.json();
    // Prevent overwriting ownership or id via PATCH
    const { id: _ignoredId, userId: _ignoredUser, ...safeBody } = body;
    const updated = await saveTrip({ ...auth.trip, ...safeBody, id });
    return NextResponse.json({ trip: updated });
  } catch (err) {
    console.error("[PATCH /api/trips/[id]]", err);
    return NextResponse.json({ error: "Failed to update trip" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id);
    if (auth.error) return auth.error;

    await deleteTrip(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/trips/[id]]", err);
    return NextResponse.json({ error: "Failed to delete trip" }, { status: 500 });
  }
}
