import { NextResponse } from "next/server";
import { validate as isUuid } from "uuid";
import { getTripByShareToken } from "@/lib/db/store";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    if (!token || !isUuid(token)) {
      return NextResponse.json({ error: "Shared trip not found" }, { status: 404 });
    }
    const trip = await getTripByShareToken(token);
    if (!trip) {
      return NextResponse.json({ error: "Shared trip not found" }, { status: 404 });
    }
    return NextResponse.json({ trip, role: "viewer" });
  } catch (err) {
    console.error("[GET /api/share/[token]]", err);
    return NextResponse.json({ error: "Failed to load shared trip" }, { status: 500 });
  }
}
