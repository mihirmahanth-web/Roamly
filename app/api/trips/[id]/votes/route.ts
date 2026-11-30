import { NextResponse } from "next/server";
import { appendChangeLog, castVote, listVotes } from "@/lib/db/collab-store";
import { getSessionUser } from "@/lib/auth/session";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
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
  try {
    const { id } = await params;
    const sessionUser = await getSessionUser();
    const { activityId, vote, voterEmail } = await req.json();

    const voter = sessionUser?.email || voterEmail || "guest@roamly";
    if (!activityId || (vote !== 1 && vote !== -1)) {
      return NextResponse.json({ error: "activityId and vote (1 or -1) required" }, { status: 400 });
    }

    const votes = await castVote(id, activityId, voter, vote);
    await appendChangeLog(
      id,
      voter,
      "activity_voted",
      `${vote === 1 ? "Upvoted" : "Downvoted"} activity ${activityId}`,
    );
    return NextResponse.json({ votes });
  } catch (err) {
    console.error("[POST /api/trips/[id]/votes]", err);
    return NextResponse.json({ error: "Failed to cast vote" }, { status: 500 });
  }
}
