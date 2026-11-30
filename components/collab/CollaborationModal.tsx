"use client";

import { useEffect, useState } from "react";
import { X, UserPlus, Trash2, History, Shield } from "lucide-react";
import type { CollaboratorRole, Trip, TripChangeLogEntry, TripCollaborator } from "@/types";

interface Props {
  trip: Trip;
  role: CollaboratorRole;
  onClose: () => void;
}

export default function CollaborationModal({ trip, role, onClose }: Props) {
  const [collaborators, setCollaborators] = useState<TripCollaborator[]>([]);
  const [changeLogs, setChangeLogs] = useState<TripChangeLogEntry[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/trips/${trip.id}/collaborators`)
      .then((r) => r.json())
      .then((d) => {
        setCollaborators(d.collaborators || []);
        setChangeLogs(d.changeLogs || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [trip.id]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/trips/${trip.id}/collaborators`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invite failed");
      setCollaborators(data.collaborators || []);
      setChangeLogs(data.changeLogs || []);
      setEmail("");
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to invite");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(targetEmail: string) {
    const res = await fetch(
      `/api/trips/${trip.id}/collaborators?email=${encodeURIComponent(targetEmail)}`,
      { method: "DELETE" },
    );
    const data = await res.json();
    if (res.ok) {
      setCollaborators(data.collaborators || []);
      setChangeLogs(data.changeLogs || []);
    }
  }

  return (
    <div className="fixed inset-0 z-[1200] bg-ocean-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-sand-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-sand-100 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-ocean-900">
              Collaborators & History
            </h2>
            <p className="text-xs text-ocean-900/50 flex items-center gap-1.5 mt-0.5">
              <Shield size={12} className="text-teal-500" />
              Your role: <span className="font-semibold capitalize">{role}</span> · Version{" "}
              {trip.version || 1}
            </p>
          </div>
          <button onClick={onClose} className="text-ocean-900/50 hover:text-ocean-900">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Invite form (Owner only) */}
          {role === "owner" && (
            <form onSubmit={handleInvite} className="bg-sand-50 p-4 rounded-xl border border-sand-200 space-y-3">
              <p className="text-xs font-semibold text-ocean-900">Invite a collaborator</p>
              {error && <p className="text-xs text-red-600">{error}</p>}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="friend@example.com"
                  className="flex-1 px-3 py-2 rounded-lg border border-sand-200 text-xs bg-white"
                />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name (optional)"
                  className="sm:w-36 px-3 py-2 rounded-lg border border-sand-200 text-xs bg-white"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center justify-center gap-1.5 bg-coral-400 hover:bg-coral-500 text-white text-xs font-semibold px-4 py-2 rounded-lg"
                >
                  <UserPlus size={14} /> Invite
                </button>
              </div>
            </form>
          )}

          {/* Collaborator list */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ocean-900/50 mb-2">
              Trip Members ({collaborators.length + 1})
            </h3>
            {loading ? (
              <p className="text-xs text-ocean-900/40">Loading…</p>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-teal-50/70 border border-teal-100">
                  <div>
                    <p className="text-xs font-semibold text-ocean-900">Trip Owner</p>
                    <p className="text-[11px] text-ocean-900/50">Full edit, finalise & delete rights</p>
                  </div>
                  <span className="text-[11px] font-semibold text-teal-700 bg-white px-2 py-0.5 rounded-full border border-teal-200">
                    Owner
                  </span>
                </div>

                {collaborators.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-sand-200"
                  >
                    <div>
                      <p className="text-xs font-semibold text-ocean-900">{c.name || c.email}</p>
                      <p className="text-[11px] text-ocean-900/50">{c.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-ocean-900/70 bg-sand-100 px-2 py-0.5 rounded-full">
                        Collaborator
                      </span>
                      {role === "owner" && (
                        <button
                          onClick={() => handleRemove(c.email)}
                          className="text-red-400 hover:text-red-600 p-1"
                          title="Remove collaborator"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Change history */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ocean-900/50 mb-2 flex items-center gap-1.5">
              <History size={13} /> Change History
            </h3>
            {changeLogs.length === 0 ? (
              <p className="text-xs text-ocean-900/40">No tracked changes yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {changeLogs.map((log) => (
                  <div
                    key={log.id}
                    className="text-xs px-3 py-2 rounded-lg bg-sand-50 border border-sand-100 flex justify-between gap-2"
                  >
                    <span>
                      <strong className="text-ocean-900">{log.actorEmail}</strong>: {log.detail}
                    </span>
                    <span className="text-[11px] text-ocean-900/40 shrink-0">
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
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
