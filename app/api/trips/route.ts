import { NextResponse } from "next/server";
import { z } from "zod";
import { listTrips, saveTrip } from "@/lib/db/store";
import { getSessionUser } from "@/lib/auth/session";
import { generateGuestCredential, setGuestTripCookie } from "@/lib/auth/authorize-trip";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";

const CreateTripSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  origin: z.string().min(1).max(160),
  originLat: z.number().finite().min(-90).max(90).optional(),
  originLng: z.number().finite().min(-180).max(180).optional(),
  destination: z.string().min(1).max(160),
  destLat: z.number().finite().min(-90).max(90).optional(),
  destLng: z.number().finite().min(-180).max(180).optional(),
  startDate: z.string().min(1).max(64),
  endDate: z.string().min(1).max(64),
  budget: z.number().finite().nonnegative().max(10_000_000),
  currency: z.string().regex(/^[A-Z]{3}$/).default("USD"),
  numTravelers: z.number().int().min(1).max(50).default(1),
  preferences: z.record(z.string(), z.unknown()).optional(),
  days: z.array(z.any()).max(31).optional(),
  costBreakdown: z.record(z.string(), z.unknown()).optional(),
});

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const trips = await listTrips(sessionUser.userId, sessionUser.email);
    return NextResponse.json({ trips });
  } catch (err) {
    console.error("[GET /api/trips]", err);
    return NextResponse.json({ error: "Failed to load trips" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`trips:create:${ip}`, 30, 15 * 60 * 1000);
  if (rate.unavailable) {
    return NextResponse.json({ error: "Service temporarily unavailable" }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSecs) } },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = CreateTripSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid trip payload" }, { status: 400 });
  }

  try {
    const sessionUser = await getSessionUser();
    const guestCred = sessionUser ? null : generateGuestCredential();

    const trip = await saveTrip({
      ...parsed.data,
      userId: sessionUser?.userId,
      guestTokenHash: guestCred ? guestCred.tokenHash : null,
      costBreakdown: parsed.data.costBreakdown as never,
      preferences: parsed.data.preferences as never,
    });

    const response = NextResponse.json({ trip }, { status: 201 });
    if (guestCred) {
      setGuestTripCookie(response, trip.id, guestCred.rawToken);
    }
    return response;
  } catch (err) {
    console.error("[POST /api/trips]", err);
    return NextResponse.json({ error: "Failed to save trip" }, { status: 500 });
  }
}
