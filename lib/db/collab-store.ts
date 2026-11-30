import { v4 as uuidv4 } from "uuid";
import { hasDatabase, prisma } from "./prisma";
import type {
  ActivityVoteSummary,
  TripChangeLogEntry,
  TripCollaborator,
  TripExpense,
} from "@/types";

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
  voterEmail: string,
  vote: 1 | -1,
): Promise<Record<string, ActivityVoteSummary>> {
  const normalized = voterEmail.trim().toLowerCase();
  if (hasDatabase()) {
    await prisma.activityVote.upsert({
      where: { tripId_activityId_voterEmail: { tripId, activityId, voterEmail: normalized } },
      create: { tripId, activityId, voterEmail: normalized, vote },
      update: { vote },
    });
  } else {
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
  if (hasDatabase()) {
    await prisma.tripChangeLog.create({
      data: { tripId, actorEmail, action, detail },
    });
    return;
  }
  const existing = memLogs.get(tripId) || [];
  const entry: TripChangeLogEntry = {
    id: uuidv4(),
    tripId,
    actorEmail,
    action,
    detail,
    createdAt: new Date().toISOString(),
  };
  memLogs.set(tripId, [entry, ...existing].slice(0, 50));
}

// ─── Split Expenses ──────────────────────────────────────────────────────────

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
      amount: r.amount,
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
      amount: row.amount,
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

export async function deleteExpense(tripId: string, expenseId: string): Promise<void> {
  if (hasDatabase()) {
    await prisma.tripExpense.deleteMany({ where: { id: expenseId, tripId } });
    return;
  }
  const existing = memExpenses.get(tripId) || [];
  memExpenses.set(
    tripId,
    existing.filter((e) => e.id !== expenseId),
  );
}
