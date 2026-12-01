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
  "Swap afternoon for a food market",
  "Suggest budget transport",
];

export default function AssistantPanel({ trip, onApplyUpdate }: Props) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: `Ask me to adjust your ${trip.destination} itinerary, find cheaper alternatives, or answer local travel questions.`,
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
        { role: "assistant", text: "Could not process that right now. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-[1100] inline-flex items-center gap-2 bg-ink hover:bg-ink/90 text-white text-xs font-medium px-4 min-h-[44px] rounded-full shadow-float transition-colors"
        >
          <MessageSquare size={15} />
          <span>Assistant</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-[1100] w-[360px] max-w-[calc(100vw-2rem)] h-[480px] bg-canvas rounded-card shadow-float border border-line flex flex-col overflow-hidden">
          <div className="bg-ink text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles size={15} />
              <span className="font-medium text-sm">Travel assistant</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-white/70 hover:text-white"
            >
              <X size={17} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-surface">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-card px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-accent text-white"
                      : "bg-canvas border border-line text-ink"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-canvas border border-line rounded-card px-3.5 py-2 text-xs text-ink-muted">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          <div className="px-3 py-2 flex gap-1.5 overflow-x-auto border-t border-line bg-canvas">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => sendMessage(s)}
                className="shrink-0 text-[11px] bg-surface hover:bg-accent-soft text-ink-secondary hover:text-accent border border-line px-2.5 py-1 rounded-full transition-colors"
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
            className="p-2.5 border-t border-line bg-canvas flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask to edit or optimise..."
              className="flex-1 min-h-[40px] px-3 rounded-full border border-line text-xs focus:outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="min-w-[40px] min-h-[40px] bg-accent hover:bg-accent-hover disabled:opacity-40 text-white rounded-full flex items-center justify-center transition-colors"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
