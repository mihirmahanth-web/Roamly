"use client";

import { useState } from "react";
import { MessageSquare, Send, X, Sparkles } from "lucide-react";
import type { CostBreakdown, Day, Trip } from "@/types";

interface Message {
  role: "user" | "assistant";
  text: string;
}

interface Props {
  trip: Trip;
  onApplyUpdate: (days: Day[], costBreakdown?: CostBreakdown) => void;
}

const SUGGESTIONS = [
  "Make day 1 cheaper",
  "Swap afternoon for a local food market",
  "Suggest budget transport options",
];

export default function AssistantPanel({ trip, onApplyUpdate }: Props) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: `Hi! I can help adjust your ${trip.destination} itinerary, find cheaper alternatives, or answer local travel questions.`,
    },
  ]);

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return;
    const userMsg = text.trim();
    setMessages((m) => [...m, { role: "user", text: userMsg }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/trips/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trip, message: userMsg }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");

      setMessages((m) => [...m, { role: "assistant", text: data.reply }]);
      if (data.days) {
        onApplyUpdate(data.days, data.costBreakdown);
      }
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: "Sorry, I couldn't process that right now. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-[1100] flex items-center gap-2 bg-ocean-900 hover:bg-ocean-800 text-white font-semibold px-4 py-3 rounded-full shadow-xl transition-all"
        >
          <MessageSquare size={18} className="text-coral-300" />
          <span className="text-sm">AI Assistant</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-[1100] w-[360px] max-w-[calc(100vw-2rem)] h-[480px] bg-white rounded-2xl shadow-2xl border border-sand-200 flex flex-col overflow-hidden">
          <div className="bg-ocean-900 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-coral-300" />
              <span className="font-semibold text-sm">Roamly AI Assistant</span>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/70 hover:text-white">
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-sand-50/50">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-coral-400 text-white"
                      : "bg-white border border-sand-200 text-ocean-900"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-sand-200 rounded-2xl px-3.5 py-2.5 text-xs text-ocean-900/50">
                  Thinking…
                </div>
              </div>
            )}
          </div>

          <div className="px-3 py-1.5 flex gap-1.5 overflow-x-auto border-t border-sand-100 bg-white">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => sendMessage(s)}
                className="shrink-0 text-[11px] bg-sand-100 hover:bg-coral-50 text-ocean-900/70 hover:text-coral-600 px-2.5 py-1 rounded-full transition-colors"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-2.5 border-t border-sand-200 bg-white flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask to edit or optimise…"
              className="flex-1 px-3 py-2 rounded-xl border border-sand-200 text-xs focus:outline-none focus:ring-2 focus:ring-coral-300"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-coral-400 hover:bg-coral-500 disabled:opacity-40 text-white p-2 rounded-xl transition-colors"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
