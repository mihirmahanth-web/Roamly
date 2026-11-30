import type { TripExpense } from "@/types";

export interface Settlement {
  from: string;
  to: string;
  amount: number;
  currency: string;
}

export interface ExpenseSplitSummary {
  totalSpent: number;
  currency: string;
  balances: Record<string, number>; // positive = owed money, negative = owes money
  settlements: Settlement[];
}

/**
 * Deterministically compute net balances and minimal greedy settlements
 * ("who owes whom") across group travelers.
 */
export function computeExpenseSplits(
  expenses: TripExpense[],
  currency = "USD",
): ExpenseSplitSummary {
  const balances: Record<string, number> = {};
  let totalSpent = 0;

  for (const exp of expenses) {
    if (!exp.amount || exp.amount <= 0) continue;
    const participants = exp.splitAmong.length > 0 ? exp.splitAmong : [exp.paidBy];
    const share = exp.amount / participants.length;

    totalSpent += exp.amount;
    balances[exp.paidBy] = (balances[exp.paidBy] || 0) + exp.amount;

    for (const person of participants) {
      balances[person] = (balances[person] || 0) - share;
    }
  }

  // Round to 2 decimal places
  for (const person of Object.keys(balances)) {
    balances[person] = Math.round(balances[person] * 100) / 100;
  }

  const debtors: Array<{ person: string; amount: number }> = [];
  const creditors: Array<{ person: string; amount: number }> = [];

  for (const [person, bal] of Object.entries(balances)) {
    if (bal < -0.01) debtors.push({ person, amount: -bal });
    else if (bal > 0.01) creditors.push({ person, amount: bal });
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const settlements: Settlement[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    if (pay > 0.01) {
      settlements.push({
        from: debtors[i].person,
        to: creditors[j].person,
        amount: Math.round(pay * 100) / 100,
        currency,
      });
    }
    debtors[i].amount -= pay;
    creditors[j].amount -= pay;
    if (debtors[i].amount < 0.01) i++;
    if (creditors[j].amount < 0.01) j++;
  }

  return {
    totalSpent: Math.round(totalSpent * 100) / 100,
    currency,
    balances,
    settlements,
  };
}
