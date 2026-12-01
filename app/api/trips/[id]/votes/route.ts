import { NextResponse } from "next/server";
import { authorizeTrip } from "@/lib/auth/authorize-trip";
import {
  appendChangeLog,
  castVote,
  InvalidActivityForTripError,
  listVotes,
} from "@/lib/db/collab-store";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "view");
    if (!auth.ok) return auth.response;

    const votes = await listVotes(id);
    return NextResponse.json({ votes });
  } catch (err) {
    console.error("[GET /api/trips/[id]/votes]", err);
    return NextResponse.json({ error: "Failed to load votes" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const { activityId, vote } = body as Record<string, unknown>;
  if (
    typeof activityId !== "string" ||
    !activityId.trim() ||
    activityId.length > 100 ||
    (vote !== 1 && vote !== -1)
  ) {
    return NextResponse.json(
      { error: "Valid activityId and vote (1 or -1) are required" },
      { status: 400 },
    );
  }

  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "vote");
    if (!auth.ok) return auth.response;

    // Voter identity is derived strictly from the verified session or guest credential
    const voter = auth.ctx.actorIdentity;
    const votes = await castVote(id, activityId.trim(), voter, vote);
    await appendChangeLog(
      id,
      voter,
      "activity_voted",
      `${vote === 1 ? "Upvoted" : "Downvoted"} activity ${activityId.trim()}`,
    );
    return NextResponse.json({ votes });
  } catch (err) {
    if (err instanceof InvalidActivityForTripError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("[POST /api/trips/[id]/votes]", err);
    return NextResponse.json({ error: "Failed to cast vote" }, { status: 500 });
  }
}
