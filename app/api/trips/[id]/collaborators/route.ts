import { NextResponse } from "next/server";
import { getTripById } from "@/lib/db/store";
import {
  addCollaborator,
  appendChangeLog,
  listChangeLogs,
  listCollaborators,
  removeCollaborator,
} from "@/lib/db/collab-store";
import { getSessionUser } from "@/lib/auth/session";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const [collaborators, changeLogs] = await Promise.all([
      listCollaborators(id),
      listChangeLogs(id),
    ]);
    return NextResponse.json({ collaborators, changeLogs });
  } catch (err) {
    console.error("[GET /api/trips/[id]/collaborators]", err);
    return NextResponse.json({ error: "Failed to load collaborators" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const trip = await getTripById(id);
    if (trip?.userId) {
      const user = await getSessionUser();
      if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
      if (user.userId !== trip.userId) {
        return NextResponse.json({ error: "Only the trip owner can invite collaborators" }, { status: 403 });
      }
    }

    const { email, name } = await req.json();
    if (!email || !String(email).includes("@")) {
      return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
    }

    const collab = await addCollaborator(id, email, name);
    await appendChangeLog(id, "owner", "collaborator_invited", `Invited ${collab.email}`);
    const collaborators = await listCollaborators(id);
    const changeLogs = await listChangeLogs(id);
    return NextResponse.json({ collaborator: collab, collaborators, changeLogs }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/trips/[id]/collaborators]", err);
    return NextResponse.json({ error: "Failed to invite collaborator" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const trip = await getTripById(id);
    if (trip?.userId) {
      const user = await getSessionUser();
      if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
      if (user.userId !== trip.userId) {
        return NextResponse.json({ error: "Only the trip owner can remove collaborators" }, { status: 403 });
      }
    }

    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email");
    if (!email) {
      return NextResponse.json({ error: "Email query param required" }, { status: 400 });
    }

    await removeCollaborator(id, email);
    await appendChangeLog(id, "owner", "collaborator_removed", `Removed ${email}`);
    const collaborators = await listCollaborators(id);
    const changeLogs = await listChangeLogs(id);
    return NextResponse.json({ collaborators, changeLogs });
  } catch (err) {
    console.error("[DELETE /api/trips/[id]/collaborators]", err);
    return NextResponse.json({ error: "Failed to remove collaborator" }, { status: 500 });
  }
}
