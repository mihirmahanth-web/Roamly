import { NextResponse } from "next/server";
import { validate as isUuid } from "uuid";
import { authorizeTrip } from "@/lib/auth/authorize-trip";
import {
  addExpense,
  appendChangeLog,
  deleteExpense,
  listExpenses,
  listTripParticipants,
} from "@/lib/db/collab-store";
import { computeExpenseSplits } from "@/lib/cost/split-expenses";
import { CURRENCIES } from "@/types";

const VALID_CURRENCIES = new Set<string>(CURRENCIES.map((c) => c.code));

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "view");
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const rawCurrency = (searchParams.get("currency") || auth.ctx.trip.currency || "USD").toUpperCase();
    const currency = VALID_CURRENCIES.has(rawCurrency) ? rawCurrency : "USD";

    const expenses = await listExpenses(id);
    const summary = computeExpenseSplits(expenses, currency);
    return NextResponse.json({ expenses, summary });
  } catch (err) {
    console.error("[GET /api/trips/[id]/expenses]", err);
    return NextResponse.json({ error: "Failed to load expenses" }, { status: 500 });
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

  const { title, amount, currency, paidBy, splitAmong } = body as Record<string, unknown>;
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > 120 ||
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 1_000_000 ||
    typeof paidBy !== "string" ||
    !paidBy.trim() ||
    paidBy.trim().length > 100
  ) {
    return NextResponse.json(
      { error: "Valid title, positive amount, and paidBy are required" },
      { status: 400 },
    );
  }

  const code = typeof currency === "string" ? currency.trim().toUpperCase() : "USD";
  if (!VALID_CURRENCIES.has(code)) {
    return NextResponse.json({ error: "Unsupported currency code" }, { status: 400 });
  }

  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "manage_expenses");
    if (!auth.ok) return auth.response;

    const rawSplit =
      Array.isArray(splitAmong) && splitAmong.length > 0
        ? splitAmong.map((p) => (typeof p === "string" ? p.trim() : "")).filter(Boolean)
        : [paidBy.trim()];

    if (rawSplit.length === 0 || rawSplit.length > 50) {
      return NextResponse.json({ error: "Invalid splitAmong participants" }, { status: 400 });
    }

    const dedupedSplit = Array.from(new Set(rawSplit));
    const trimmedPaidBy = paidBy.trim();

    // For registered trips with collaborators, enforce that payer and split participants
    // belong to the trip (owner or invited collaborators).
    if (auth.ctx.trip.userId) {
      const validParticipants = await listTripParticipants(id);
      validParticipants.add(auth.ctx.actorIdentity.toLowerCase());
      const allValid =
        validParticipants.has(trimmedPaidBy.toLowerCase()) &&
        dedupedSplit.every((p) => validParticipants.has(p.toLowerCase()));
      if (!allValid) {
        return NextResponse.json(
          { error: "All expense participants must be members of this trip" },
          { status: 400 },
        );
      }
    }

    const roundedAmount = Math.round(amount * 100) / 100;
    const expense = await addExpense(id, {
      title: title.trim(),
      amount: roundedAmount,
      currency: code,
      paidBy: trimmedPaidBy,
      splitAmong: dedupedSplit,
    });

    await appendChangeLog(
      id,
      auth.ctx.actorIdentity,
      "expense_added",
      `Added ${expense.title} (${expense.currency} ${expense.amount})`,
    );

    const expenses = await listExpenses(id);
    const summary = computeExpenseSplits(expenses, expense.currency);
    return NextResponse.json({ expense, expenses, summary }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/trips/[id]/expenses]", err);
    return NextResponse.json({ error: "Failed to add expense" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const auth = await authorizeTrip(id, "manage_expenses");
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const expenseId = searchParams.get("expenseId");
    const rawCurrency = (searchParams.get("currency") || auth.ctx.trip.currency || "USD").toUpperCase();
    const currency = VALID_CURRENCIES.has(rawCurrency) ? rawCurrency : "USD";

    if (!expenseId || !isUuid(expenseId)) {
      return NextResponse.json({ error: "Valid expenseId required" }, { status: 400 });
    }

    const deleted = await deleteExpense(id, expenseId);
    if (!deleted) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    await appendChangeLog(
      id,
      auth.ctx.actorIdentity,
      "expense_deleted",
      `Removed expense ${expenseId}`,
    );

    const expenses = await listExpenses(id);
    const summary = computeExpenseSplits(expenses, currency);
    return NextResponse.json({ expenses, summary });
  } catch (err) {
    console.error("[DELETE /api/trips/[id]/expenses]", err);
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}
