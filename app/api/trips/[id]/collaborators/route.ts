import { NextResponse } from "next/server";
import { authorizeTrip } from "@/lib/auth/authorize-trip";
import {
  addCollaborator,
  appendChangeLog,
  listChangeLogs,
  listCollaborators,
  removeCollaborator,
} from "@/lib/db/collab-store";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "view");
    if (!auth.ok) return auth.response;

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
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const { email, name } = body as Record<string, unknown>;
  if (
    typeof email !== "string" ||
    !email.trim() ||
    email.trim().length > 254 ||
    !EMAIL_RE.test(email.trim())
  ) {
    return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
  }

  if (name !== undefined && (typeof name !== "string" || name.trim().length > 100)) {
    return NextResponse.json({ error: "Invalid collaborator name" }, { status: 400 });
  }

  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "manage_collaborators");
    if (!auth.ok) return auth.response;

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === auth.ctx.actorIdentity.toLowerCase()) {
      return NextResponse.json(
        { error: "Owner cannot be invited as a collaborator" },
        { status: 400 },
      );
    }

    const collab = await addCollaborator(
      id,
      normalizedEmail,
      typeof name === "string" && name.trim() ? name.trim() : undefined,
    );
    await appendChangeLog(
      id,
      auth.ctx.actorIdentity,
      "collaborator_invited",
      `Invited ${collab.email}`,
    );
    const [collaborators, changeLogs] = await Promise.all([
      listCollaborators(id),
      listChangeLogs(id),
    ]);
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
    const auth = await authorizeTrip(id, "manage_collaborators");
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email");
    if (!email || !EMAIL_RE.test(email.trim())) {
      return NextResponse.json({ error: "Valid email query param required" }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    await removeCollaborator(id, normalizedEmail);
    await appendChangeLog(
      id,
      auth.ctx.actorIdentity,
      "collaborator_removed",
      `Removed ${normalizedEmail}`,
    );
    const [collaborators, changeLogs] = await Promise.all([
      listCollaborators(id),
      listChangeLogs(id),
    ]);
    return NextResponse.json({ collaborators, changeLogs });
  } catch (err) {
    console.error("[DELETE /api/trips/[id]/collaborators]", err);
    return NextResponse.json({ error: "Failed to remove collaborator" }, { status: 500 });
  }
}
