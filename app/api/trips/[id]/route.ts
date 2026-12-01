import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteTrip, saveTrip, VersionConflictError } from "@/lib/db/store";
import { appendChangeLog } from "@/lib/db/collab-store";
import { authorizeTrip, clearGuestTripCookie } from "@/lib/auth/authorize-trip";

const PatchTripSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  budget: z.number().finite().nonnegative().max(10_000_000).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  numTravelers: z.number().int().min(1).max(50).optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
  days: z.array(z.any()).max(31).optional(),
  costBreakdown: z.record(z.string(), z.unknown()).optional(),
  expectedVersion: z.number().int().positive().optional(),
  changeSummary: z.string().max(300).optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "view");
    if (!auth.ok) return auth.response;
    return NextResponse.json({ trip: auth.ctx.trip, role: auth.ctx.role });
  } catch (err) {
    console.error("[GET /api/trips/[id]]", err);
    return NextResponse.json({ error: "Failed to fetch trip" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = PatchTripSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "edit_itinerary");
    if (!auth.ok) return auth.response;

    const { changeSummary, expectedVersion, ...whitelisted } = parsed.data;

    const updated = await saveTrip({
      ...auth.ctx.trip,
      ...(whitelisted as object),
      id,
      expectedVersion:
        typeof expectedVersion === "number" ? expectedVersion : auth.ctx.trip.version,
    });

    await appendChangeLog(
      id,
      auth.ctx.actorIdentity,
      "itinerary_updated",
      typeof changeSummary === "string" && changeSummary.trim()
        ? changeSummary.trim()
        : `Updated itinerary (v${updated.version})`,
    );

    return NextResponse.json({ trip: updated, role: auth.ctx.role });
  } catch (err) {
    if (err instanceof VersionConflictError) {
      return NextResponse.json(
        { error: err.message, currentVersion: err.currentVersion },
        { status: 409 },
      );
    }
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
    const auth = await authorizeTrip(id, "delete_trip");
    if (!auth.ok) return auth.response;

    await deleteTrip(id);
    const response = NextResponse.json({ success: true });
    if (auth.ctx.identityType === "guest_owner") {
      clearGuestTripCookie(response, id);
    }
    return response;
  } catch (err) {
    console.error("[DELETE /api/trips/[id]]", err);
    return NextResponse.json({ error: "Failed to delete trip" }, { status: 500 });
  }
}
