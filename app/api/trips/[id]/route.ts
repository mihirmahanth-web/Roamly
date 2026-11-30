import { NextResponse } from "next/server";
import { deleteTrip, getTripById, saveTrip, VersionConflictError } from "@/lib/db/store";
import { appendChangeLog, listCollaborators } from "@/lib/db/collab-store";
import { getSessionUser } from "@/lib/auth/session";
import type { CollaboratorRole } from "@/types";

async function authorizeTrip(id: string) {
  const trip = await getTripById(id);
  if (!trip) {
    return { error: NextResponse.json({ error: "Trip not found" }, { status: 404 }) };
  }
  if (!trip.userId) {
    return { trip, role: "owner" as CollaboratorRole, actorEmail: "guest" };
  }
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return { error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }
  if (sessionUser.userId === trip.userId) {
    return { trip, role: "owner" as CollaboratorRole, actorEmail: sessionUser.email };
  }
  const collabs = await listCollaborators(id);
  const isCollab = collabs.some((c) => c.email === sessionUser.email.toLowerCase());
  if (!isCollab) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { trip, role: "collaborator" as CollaboratorRole, actorEmail: sessionUser.email };
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id);
    if (auth.error) return auth.error;
    return NextResponse.json({ trip: auth.trip, role: auth.role });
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
    const { id: _ignoredId, userId: _ignoredUser, changeSummary, expectedVersion, ...safeBody } =
      body;

    const updated = await saveTrip({
      ...auth.trip,
      ...safeBody,
      id,
      expectedVersion:
        typeof expectedVersion === "number" ? expectedVersion : auth.trip.version,
    });

    await appendChangeLog(
      id,
      auth.actorEmail,
      "itinerary_updated",
      typeof changeSummary === "string" && changeSummary.trim()
        ? changeSummary.trim()
        : `Updated itinerary (v${updated.version})`,
    );

    return NextResponse.json({ trip: updated, role: auth.role });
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
    const auth = await authorizeTrip(id);
    if (auth.error) return auth.error;
    if (auth.role !== "owner") {
      return NextResponse.json(
        { error: "Only the trip owner can delete this trip" },
        { status: 403 },
      );
    }

    await deleteTrip(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/trips/[id]]", err);
    return NextResponse.json({ error: "Failed to delete trip" }, { status: 500 });
  }
}
