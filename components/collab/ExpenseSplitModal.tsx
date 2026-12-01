"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, ArrowRight } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { Trip, TripExpense } from "@/types";
import type { ExpenseSplitSummary } from "@/lib/cost/split-expenses";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface Props {
  trip: Trip;
  onClose: () => void;
}

export default function ExpenseSplitModal({ trip, onClose }: Props) {
  const [expenses, setExpenses] = useState<TripExpense[]>([]);
  const [summary, setSummary] = useState<ExpenseSplitSummary | null>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState("You");
  const [splitWith, setSplitWith] = useState("You, Alex");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/trips/${trip.id}/expenses?currency=${encodeURIComponent(trip.currency)}`)
      .then((r) => r.json())
      .then((d) => {
        setExpenses(d.expenses || []);
        setSummary(d.summary || null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [trip.id, trip.currency]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || !num || num <= 0 || !paidBy.trim()) return;

    const splitAmong = splitWith
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch(`/api/trips/${trip.id}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        amount: num,
        currency: trip.currency,
        paidBy: paidBy.trim(),
        splitAmong: splitAmong.length > 0 ? splitAmong : [paidBy.trim()],
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setExpenses(data.expenses || []);
      setSummary(data.summary || null);
      setTitle("");
      setAmount("");
    }
  }

  async function handleDelete(expenseId: string) {
    const res = await fetch(
      `/api/trips/${trip.id}/expenses?expenseId=${encodeURIComponent(expenseId)}&currency=${encodeURIComponent(trip.currency)}`,
      { method: "DELETE" },
    );
    const data = await res.json();
    if (res.ok) {
      setExpenses(data.expenses || []);
      setSummary(data.summary || null);
    }
  }

  return (
    <Modal
      title="Split group expenses"
      subtitle="Track who paid and calculate equal-split settlements"
      onClose={onClose}
    >
      <div className="p-6 space-y-6">
        <Card className="p-4 bg-surface">
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Expense (e.g. Group dinner)"
                className="min-h-[40px] text-xs"
              />
              <Input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Amount (${trip.currency})`}
                className="min-h-[40px] text-xs"
              />
              <Input
                type="text"
                required
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                placeholder="Paid by"
                className="min-h-[40px] text-xs"
              />
              <Input
                type="text"
                required
                value={splitWith}
                onChange={(e) => setSplitWith(e.target.value)}
                placeholder="Split among (comma-separated)"
                className="min-h-[40px] text-xs"
              />
            </div>
            <Button type="submit" size="sm">
              <Plus size={14} /> Add shared expense
            </Button>
          </form>
        </Card>

        {summary && summary.settlements.length > 0 && (
          <Card className="p-4 bg-accent-soft border-accent/30 space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
                Settlement summary
              </h3>
              <span className="text-xs font-semibold text-ink">
                Total: {formatCurrency(summary.totalSpent, trip.currency)}
              </span>
            </div>
            {summary.settlements.map((s, i) => (
              <div key={i} className="flex items-center gap-2 text-xs text-ink">
                <span className="font-semibold">{s.from}</span>
                <ArrowRight size={12} className="text-accent" />
                <span className="font-semibold">{s.to}</span>
                <span className="ml-auto font-semibold text-accent">
                  {formatCurrency(s.amount, trip.currency)}
                </span>
              </div>
            ))}
          </Card>
        )}

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted mb-2.5">
            Expenses ({expenses.length})
          </h3>
          {loading ? (
            <p className="text-xs text-ink-muted">Loading...</p>
          ) : expenses.length === 0 ? (
            <p className="text-xs text-ink-muted">No shared expenses logged yet.</p>
          ) : (
            <div className="space-y-2">
              {expenses.map((exp) => (
                <Card
                  key={exp.id}
                  className="px-3.5 py-2.5 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-semibold text-ink">{exp.title}</p>
                    <p className="text-[11px] text-ink-secondary">
                      Paid by {exp.paidBy} · Split among {exp.splitAmong.join(", ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-ink">
                      {formatCurrency(exp.amount, exp.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(exp.id)}
                      aria-label={`Delete ${exp.title}`}
                      className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full text-status-conflict hover:bg-status-conflict-bg"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
