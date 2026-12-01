"use client";

import { useEffect, useState } from "react";
import { UserPlus, Trash2, History, Shield } from "lucide-react";
import type { CollaboratorRole, Trip, TripChangeLogEntry, TripCollaborator } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { Card, Badge } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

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
    <Modal
      title="Collaborators & history"
      subtitle={`Your role: ${role} · Version ${trip.version || 1}`}
      onClose={onClose}
    >
      <div className="p-6 space-y-6">
        {role === "owner" && (
          <Card className="p-4 bg-surface space-y-3">
            <p className="text-xs font-semibold text-ink flex items-center gap-1.5">
              <Shield size={13} className="text-accent" /> Invite a collaborator
            </p>
            {error && <p className="text-xs text-status-conflict">{error}</p>}
            <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-2">
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="friend@example.com"
                className="flex-1 min-h-[40px] text-xs"
              />
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name (optional)"
                className="sm:w-36 min-h-[40px] text-xs"
              />
              <Button type="submit" size="sm" disabled={submitting}>
                <UserPlus size={14} /> Invite
              </Button>
            </form>
          </Card>
        )}

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted mb-2.5">
            Trip members ({collaborators.length + 1})
          </h3>
          {loading ? (
            <p className="text-xs text-ink-muted">Loading...</p>
          ) : (
            <div className="space-y-2">
              <Card className="px-3.5 py-2.5 bg-surface flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-ink">Trip owner</p>
                  <p className="text-[11px] text-ink-secondary">
                    Full edit, finalise, and delete rights
                  </p>
                </div>
                <Badge>Owner</Badge>
              </Card>

              {collaborators.map((c) => (
                <Card
                  key={c.id}
                  className="px-3.5 py-2.5 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-semibold text-ink">{c.name || c.email}</p>
                    <p className="text-[11px] text-ink-secondary">{c.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>Collaborator</Badge>
                    {role === "owner" && (
                      <button
                        type="button"
                        onClick={() => handleRemove(c.email)}
                        aria-label={`Remove ${c.email}`}
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full text-status-conflict hover:bg-status-conflict-bg"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted mb-2.5 flex items-center gap-1.5">
            <History size={13} /> Change history
          </h3>
          {changeLogs.length === 0 ? (
            <p className="text-xs text-ink-muted">No tracked changes yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {changeLogs.map((log) => (
                <div
                  key={log.id}
                  className="text-xs px-3 py-2 rounded-[10px] bg-surface border border-line flex justify-between gap-2"
                >
                  <span>
                    <strong className="text-ink">{log.actorEmail}</strong>: {log.detail}
                  </span>
                  <span className="text-[11px] text-ink-muted shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
