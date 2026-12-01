import { v4 as uuidv4 } from "uuid";
import { hasDatabase, prisma } from "./prisma.ts";
import { findUserById, getTripById } from "./store.ts";
import type {
  ActivityVoteSummary,
  TripChangeLogEntry,
  TripCollaborator,
  TripExpense,
} from "@/types";

export class InvalidActivityForTripError extends Error {
  constructor() {
    super("Activity does not belong to this trip");
    this.name = "InvalidActivityForTripError";
  }
}

const globalCollab = globalThis as unknown as {
  roamlyCollaborators?: Map<string, TripCollaborator[]>;
  roamlyVotes?: Map<string, Array<{ activityId: string; voterEmail: string; vote: 1 | -1 }>>;
  roamlyChangeLogs?: Map<string, TripChangeLogEntry[]>;
  roamlyExpenses?: Map<string, TripExpense[]>;
};

const memCollabs = (globalCollab.roamlyCollaborators ??= new Map<string, TripCollaborator[]>());
const memVotes = (globalCollab.roamlyVotes ??= new Map<
  string,
  Array<{ activityId: string; voterEmail: string; vote: 1 | -1 }>
>());
const memLogs = (globalCollab.roamlyChangeLogs ??= new Map<string, TripChangeLogEntry[]>());
const memExpenses = (globalCollab.roamlyExpenses ??= new Map<string, TripExpense[]>());

// ─── Collaborators ───────────────────────────────────────────────────────────

export async function listCollaborators(tripId: string): Promise<TripCollaborator[]> {
  if (hasDatabase()) {
    const rows = await prisma.tripCollaborator.findMany({
      where: { tripId },
      orderBy: { invitedAt: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      tripId: r.tripId,
      email: r.email,
      name: r.name ?? undefined,
      role: (r.role as "owner" | "collaborator") || "collaborator",
      invitedAt: r.invitedAt.toISOString(),
    }));
  }
  return memCollabs.get(tripId) || [];
}

export async function addCollaborator(
  tripId: string,
  email: string,
  name?: string,
): Promise<TripCollaborator> {
  const normalized = email.trim().toLowerCase();
  if (hasDatabase()) {
    const row = await prisma.tripCollaborator.upsert({
      where: { tripId_email: { tripId, email: normalized } },
      create: { tripId, email: normalized, name: name || null, role: "collaborator" },
      update: { name: name || undefined },
    });
    return {
      id: row.id,
      tripId: row.tripId,
      email: row.email,
      name: row.name ?? undefined,
      role: "collaborator",
      invitedAt: row.invitedAt.toISOString(),
    };
  }
  const existing = memCollabs.get(tripId) || [];
  const found = existing.find((c) => c.email === normalized);
  if (found) return found;
  const created: TripCollaborator = {
    id: uuidv4(),
    tripId,
    email: normalized,
    name,
    role: "collaborator",
    invitedAt: new Date().toISOString(),
  };
  memCollabs.set(tripId, [...existing, created]);
  return created;
}

export async function removeCollaborator(tripId: string, email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (hasDatabase()) {
    await prisma.tripCollaborator.deleteMany({ where: { tripId, email: normalized } });
    return;
  }
  const existing = memCollabs.get(tripId) || [];
  memCollabs.set(
    tripId,
    existing.filter((c) => c.email !== normalized),
  );
}

// ─── Votes ───────────────────────────────────────────────────────────────────

export async function listVotes(tripId: string): Promise<Record<string, ActivityVoteSummary>> {
  const rows = hasDatabase()
    ? (await prisma.activityVote.findMany({ where: { tripId } })).map((r) => ({
        activityId: r.activityId,
        voterEmail: r.voterEmail,
        vote: (r.vote === -1 ? -1 : 1) as 1 | -1,
      }))
    : memVotes.get(tripId) || [];

  const summary: Record<string, ActivityVoteSummary> = {};
  for (const r of rows) {
    if (!summary[r.activityId]) {
      summary[r.activityId] = { activityId: r.activityId, upvotes: 0, downvotes: 0, voters: {} };
    }
    summary[r.activityId].voters[r.voterEmail] = r.vote;
    if (r.vote === 1) summary[r.activityId].upvotes += 1;
    else summary[r.activityId].downvotes += 1;
  }
  return summary;
}

export async function castVote(
  tripId: string,
  activityId: string,
  voterIdentity: string,
  vote: 1 | -1,
): Promise<Record<string, ActivityVoteSummary>> {
  const normalized = voterIdentity.trim().toLowerCase();

  if (hasDatabase()) {
    await prisma.$transaction(
      async (tx) => {
        const activity = await tx.activity.findUnique({
          where: { id: activityId },
          include: { day: { select: { tripId: true } } },
        });
        if (!activity || activity.day.tripId !== tripId) {
          throw new InvalidActivityForTripError();
        }

        await tx.activityVote.upsert({
          where: { tripId_activityId_voterEmail: { tripId, activityId, voterEmail: normalized } },
          create: { tripId, activityId, voterEmail: normalized, vote },
          update: { vote },
        });
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
  } else {
    const trip = await getTripById(tripId);
    const belongs = Boolean(
      trip?.days?.some((d) => d.activities.some((a) => a.id === activityId)),
    );
    if (!belongs) {
      throw new InvalidActivityForTripError();
    }

    const existing = memVotes.get(tripId) || [];
    const filtered = existing.filter(
      (v) => !(v.activityId === activityId && v.voterEmail === normalized),
    );
    memVotes.set(tripId, [...filtered, { activityId, voterEmail: normalized, vote }]);
  }

  return listVotes(tripId);
}

// ─── Change History ──────────────────────────────────────────────────────────

export async function listChangeLogs(tripId: string): Promise<TripChangeLogEntry[]> {
  if (hasDatabase()) {
    const rows = await prisma.tripChangeLog.findMany({
      where: { tripId },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return rows.map((r) => ({
      id: r.id,
      tripId: r.tripId,
      actorEmail: r.actorEmail,
      action: r.action,
      detail: r.detail,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return (memLogs.get(tripId) || []).slice(0, 30);
}

export async function appendChangeLog(
  tripId: string,
  actorEmail: string,
  action: string,
  detail: string,
): Promise<void> {
  const safeActor = actorEmail.trim().slice(0, 254);
  const safeAction = action.trim().slice(0, 64);
  const safeDetail = detail.trim().slice(0, 500);

  if (hasDatabase()) {
    await prisma.tripChangeLog.create({
      data: {
        tripId,
        actorEmail: safeActor,
        action: safeAction,
        detail: safeDetail,
      },
    });
    return;
  }
  const existing = memLogs.get(tripId) || [];
  const entry: TripChangeLogEntry = {
    id: uuidv4(),
    tripId,
    actorEmail: safeActor,
    action: safeAction,
    detail: safeDetail,
    createdAt: new Date().toISOString(),
  };
  memLogs.set(tripId, [entry, ...existing].slice(0, 50));
}

// ─── Split Expenses ──────────────────────────────────────────────────────────

export async function listTripParticipants(tripId: string): Promise<Set<string>> {
  const participants = new Set<string>();
  const trip = await getTripById(tripId);
  if (!trip) return participants;

  if (trip.userId) {
    const owner = await findUserById(trip.userId);
    if (owner?.email) participants.add(owner.email.toLowerCase());
    if (owner?.name) participants.add(owner.name.trim().toLowerCase());
  }

  const collabs = await listCollaborators(tripId);
  for (const c of collabs) {
    participants.add(c.email.toLowerCase());
    if (c.name) participants.add(c.name.trim().toLowerCase());
  }

  return participants;
}

export async function listExpenses(tripId: string): Promise<TripExpense[]> {
  if (hasDatabase()) {
    const rows = await prisma.tripExpense.findMany({
      where: { tripId },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      tripId: r.tripId,
      title: r.title,
      amount: Number(r.amount),
      currency: r.currency,
      paidBy: r.paidBy,
      splitAmong: Array.isArray(r.splitAmong) ? (r.splitAmong as string[]) : [],
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return memExpenses.get(tripId) || [];
}

export async function addExpense(
  tripId: string,
  input: Omit<TripExpense, "id" | "tripId" | "createdAt">,
): Promise<TripExpense> {
  if (hasDatabase()) {
    const row = await prisma.tripExpense.create({
      data: {
        tripId,
        title: input.title,
        amount: input.amount,
        currency: input.currency,
        paidBy: input.paidBy,
        splitAmong: input.splitAmong as object,
      },
    });
    return {
      id: row.id,
      tripId: row.tripId,
      title: row.title,
      amount: Number(row.amount),
      currency: row.currency,
      paidBy: row.paidBy,
      splitAmong: Array.isArray(row.splitAmong) ? (row.splitAmong as string[]) : [],
      createdAt: row.createdAt.toISOString(),
    };
  }
  const existing = memExpenses.get(tripId) || [];
  const created: TripExpense = {
    id: uuidv4(),
    tripId,
    title: input.title,
    amount: input.amount,
    currency: input.currency,
    paidBy: input.paidBy,
    splitAmong: input.splitAmong,
    createdAt: new Date().toISOString(),
  };
  memExpenses.set(tripId, [created, ...existing]);
  return created;
}

export async function deleteExpense(tripId: string, expenseId: string): Promise<boolean> {
  if (hasDatabase()) {
    const res = await prisma.tripExpense.deleteMany({ where: { id: expenseId, tripId } });
    return res.count > 0;
  }
  const existing = memExpenses.get(tripId) || [];
  const next = existing.filter((e) => e.id !== expenseId);
  if (next.length === existing.length) return false;
  memExpenses.set(tripId, next);
  return true;
}
