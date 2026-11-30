"use client";

import { useEffect, useState } from "react";
import { X, Plus, Trash2, ArrowRight } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { Trip, TripExpense } from "@/types";
import type { ExpenseSplitSummary } from "@/lib/cost/split-expenses";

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
    <div className="fixed inset-0 z-[1200] bg-ocean-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-sand-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-sand-100 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-ocean-900">Split Group Expenses</h2>
            <p className="text-xs text-ocean-900/50">
              Track who paid and calculate automatic settlements
            </p>
          </div>
          <button onClick={onClose} className="text-ocean-900/50 hover:text-ocean-900">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <form onSubmit={handleAdd} className="bg-sand-50 p-4 rounded-xl border border-sand-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Expense (e.g. Group Dinner)"
                className="px-3 py-2 rounded-lg border border-sand-200 text-xs bg-white"
              />
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Amount (${trip.currency})`}
                className="px-3 py-2 rounded-lg border border-sand-200 text-xs bg-white"
              />
              <input
                type="text"
                required
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                placeholder="Paid by (e.g. You)"
                className="px-3 py-2 rounded-lg border border-sand-200 text-xs bg-white"
              />
              <input
                type="text"
                required
                value={splitWith}
                onChange={(e) => setSplitWith(e.target.value)}
                placeholder="Split among (comma-separated)"
                className="px-3 py-2 rounded-lg border border-sand-200 text-xs bg-white"
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 bg-coral-400 hover:bg-coral-500 text-white text-xs font-semibold px-4 py-2 rounded-lg"
            >
              <Plus size={14} /> Add shared expense
            </button>
          </form>

          {/* Settlements */}
          {summary && summary.settlements.length > 0 && (
            <div className="bg-teal-50/70 border border-teal-200 rounded-xl p-4 space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-bold uppercase tracking-wide text-teal-800">
                  Settlement Summary
                </h3>
                <span className="text-xs font-semibold text-teal-800">
                  Total: {formatCurrency(summary.totalSpent, trip.currency)}
                </span>
              </div>
              {summary.settlements.map((s, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-ocean-900">
                  <span className="font-semibold">{s.from}</span>
                  <ArrowRight size={12} className="text-teal-600" />
                  <span className="font-semibold">{s.to}</span>
                  <span className="ml-auto font-bold text-teal-700">
                    {formatCurrency(s.amount, trip.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Expense list */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ocean-900/50 mb-2">
              Expenses ({expenses.length})
            </h3>
            {loading ? (
              <p className="text-xs text-ocean-900/40">Loading…</p>
            ) : expenses.length === 0 ? (
              <p className="text-xs text-ocean-900/40">No shared expenses logged yet.</p>
            ) : (
              <div className="space-y-2">
                {expenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-sand-200"
                  >
                    <div>
                      <p className="text-xs font-semibold text-ocean-900">{exp.title}</p>
                      <p className="text-[11px] text-ocean-900/50">
                        Paid by {exp.paidBy} · Split among {exp.splitAmong.join(", ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-ocean-900">
                        {formatCurrency(exp.amount, exp.currency)}
                      </span>
                      <button
                        onClick={() => handleDelete(exp.id)}
                        className="text-red-400 hover:text-red-600 p-1"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
