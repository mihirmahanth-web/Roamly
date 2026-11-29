import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { getTripById, saveTrip } from "@/lib/db/store";
import { getSessionUser } from "@/lib/auth/session";

/**
 * Rotate (regenerate) a trip's shareToken, revoking any previously shared link.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const trip = await getTripById(id);
    if (!trip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    if (trip.userId) {
      const sessionUser = await getSessionUser();
      if (!sessionUser) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 });
      }
      if (sessionUser.userId !== trip.userId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const updated = await saveTrip({
      ...trip,
      id,
      shareToken: uuidv4(),
    });
    return NextResponse.json({ shareToken: updated.shareToken, trip: updated });
  } catch (err) {
    console.error("[POST /api/trips/[id]/share]", err);
    return NextResponse.json({ error: "Failed to rotate share link" }, { status: 500 });
  }
}
