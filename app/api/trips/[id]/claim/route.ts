import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { validate as isUuid } from "uuid";
import { getSessionUser } from "@/lib/auth/session";
import { verifyOpaqueToken } from "@/lib/auth/crypto";
import { clearGuestTripCookie, guestCookieName } from "@/lib/auth/authorize-trip";
import {
  claimGuestTrip,
  getTripSecurityRecord,
  TripClaimConflictError,
} from "@/lib/db/store";
import { appendChangeLog } from "@/lib/db/collab-store";

/**
 * Explicitly claim a verified guest trip into the authenticated user's account.
 * Requires both a valid user session AND the matching HttpOnly guest ownership cookie.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await params;
    if (!id || !isUuid(id)) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    const record = await getTripSecurityRecord(id);
    if (!record) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    if (record.trip.userId) {
      if (record.trip.userId === sessionUser.userId) {
        return NextResponse.json({ trip: record.trip });
      }
      return NextResponse.json({ error: "Not authorised" }, { status: 403 });
    }

    if (!record.guestTokenHash) {
      return NextResponse.json({ error: "Not authorised" }, { status: 403 });
    }

    const cookieStore = await cookies();
    const guestCookie = cookieStore.get(guestCookieName(id))?.value;
    if (!guestCookie || !verifyOpaqueToken(guestCookie, record.guestTokenHash)) {
      return NextResponse.json({ error: "Not authorised" }, { status: 403 });
    }

    const claimed = await claimGuestTrip(id, sessionUser.userId, record.guestTokenHash);
    if (!claimed) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    await appendChangeLog(id, sessionUser.email, "trip_claimed", "Claimed guest trip to account");
    const response = NextResponse.json({ trip: claimed });
    clearGuestTripCookie(response, id);
    return response;
  } catch (err) {
    if (err instanceof TripClaimConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("[POST /api/trips/[id]/claim]", err);
    return NextResponse.json({ error: "Failed to claim trip" }, { status: 500 });
  }
}
