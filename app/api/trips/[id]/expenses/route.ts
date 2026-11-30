import { NextResponse } from "next/server";
import {
  addExpense,
  appendChangeLog,
  deleteExpense,
  listExpenses,
} from "@/lib/db/collab-store";
import { computeExpenseSplits } from "@/lib/cost/split-expenses";
import { getSessionUser } from "@/lib/auth/session";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const currency = searchParams.get("currency") || "USD";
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
  try {
    const { id } = await params;
    const sessionUser = await getSessionUser();
    const body = await req.json();
    const { title, amount, currency, paidBy, splitAmong } = body;

    if (!title || typeof amount !== "number" || amount <= 0 || !paidBy) {
      return NextResponse.json(
        { error: "title, positive amount, and paidBy are required" },
        { status: 400 },
      );
    }

    const participants =
      Array.isArray(splitAmong) && splitAmong.length > 0 ? splitAmong : [paidBy];

    const expense = await addExpense(id, {
      title: String(title).trim(),
      amount,
      currency: currency || "USD",
      paidBy: String(paidBy).trim(),
      splitAmong: participants.map((p: unknown) => String(p).trim()).filter(Boolean),
    });

    await appendChangeLog(
      id,
      sessionUser?.email || paidBy,
      "expense_added",
      `Added ${expense.title} (${expense.currency} ${expense.amount}) paid by ${expense.paidBy}`,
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
    const { searchParams } = new URL(req.url);
    const expenseId = searchParams.get("expenseId");
    const currency = searchParams.get("currency") || "USD";

    if (!expenseId) {
      return NextResponse.json({ error: "expenseId required" }, { status: 400 });
    }

    await deleteExpense(id, expenseId);
    const expenses = await listExpenses(id);
    const summary = computeExpenseSplits(expenses, currency);
    return NextResponse.json({ expenses, summary });
  } catch (err) {
    console.error("[DELETE /api/trips/[id]/expenses]", err);
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}
