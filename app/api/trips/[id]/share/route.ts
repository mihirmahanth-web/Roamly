import { NextResponse } from "next/server";
import { authorizeTrip } from "@/lib/auth/authorize-trip";
import { revokeTripShareToken, rotateTripShareToken } from "@/lib/db/store";
import { appendChangeLog } from "@/lib/db/collab-store";

/**
 * Rotate (regenerate) a trip's shareToken, revoking any previously shared link.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "manage_sharing");
    if (!auth.ok) return auth.response;

    let expiresAt: string | null = null;
    try {
      const body = (await req.json()) as { expiresInDays?: unknown };
      if (
        typeof body?.expiresInDays === "number" &&
        Number.isFinite(body.expiresInDays) &&
        body.expiresInDays >= 1 &&
        body.expiresInDays <= 90
      ) {
        expiresAt = new Date(
          Date.now() + body.expiresInDays * 24 * 60 * 60 * 1000,
        ).toISOString();
      }
    } catch {
      // Optional body
    }

    const rotated = await rotateTripShareToken(id, expiresAt);
    if (!rotated) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    await appendChangeLog(id, auth.ctx.actorIdentity, "share_rotated", "Rotated share link");
    return NextResponse.json({ shareToken: rotated.shareToken, trip: rotated.trip });
  } catch (err) {
    console.error("[POST /api/trips/[id]/share]", err);
    return NextResponse.json({ error: "Failed to rotate share link" }, { status: 500 });
  }
}

/**
 * Explicitly revoke the active share link so public visitors can no longer view it.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "manage_sharing");
    if (!auth.ok) return auth.response;

    await revokeTripShareToken(id);
    await appendChangeLog(id, auth.ctx.actorIdentity, "share_revoked", "Revoked share link");
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/trips/[id]/share]", err);
    return NextResponse.json({ error: "Failed to revoke share link" }, { status: 500 });
  }
}
