"use client";

import { useState } from "react";
import type {
  Trip,
  Day,
  Activity,
  ActivityType,
  ActivityVoteSummary,
} from "@/types";
import {
  formatShortDate,
  activityTypeLabel,
  cn,
  formatCurrency,
  getDayColor,
} from "@/lib/utils";
import { haversineMetres } from "@/lib/scheduling/optimizer";
import {
  Pin,
  AlertTriangle,
  Trash2,
  Clock,
  Pencil,
  Check,
  X,
  Sparkles,
  Plus,
  ThumbsUp,
  ThumbsDown,
  MapPin,
  Utensils,
  BedDouble,
  Train,
  Landmark,
  Columns3,
  List,
  Footprints,
  Car,
} from "lucide-react";
import { StatusBadge, Badge } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";

interface Props {
  trip: Trip;
  activeDay: number;
  selectedActivityId: string | null;
  onDayChange: (day: number) => void;
  onActivitySelect: (id: string | null) => void;
  onTripUpdate: (trip: Trip) => void;
  onReoptimise?: () => Promise<void> | void;
  reoptimising?: boolean;
  votes?: Record<string, ActivityVoteSummary>;
  onVote?: (activityId: string, vote: 1 | -1) => void;
}

function TypeIcon({ type, size = 15 }: { type: ActivityType | string; size?: number }) {
  if (type === "restaurant") return <Utensils size={size} />;
  if (type === "hotel") return <BedDouble size={size} />;
  if (type === "transport") return <Train size={size} />;
  if (type === "attraction") return <Landmark size={size} />;
  return <MapPin size={size} />;
}

function computeTravelLeg(a: Activity, b: Activity): { km: string; mins: number; walk: boolean } | null {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null;
  const metres = haversineMetres(a.lat, a.lng, b.lat, b.lng);
  const kmVal = metres / 1000;
  const walk = metres < 1200;
  const speedMps = walk ? 1.25 : 7.8;
  const mins = Math.max(3, Math.round(metres / speedMps / 60));
  return { km: kmVal.toFixed(1), mins, walk };
}

export default function ItineraryView({
  trip,
  activeDay,
  selectedActivityId,
  onDayChange,
  onActivitySelect,
  onTripUpdate,
  onReoptimise,
  reoptimising = false,
  votes = {},
  onVote,
}: Props) {
  const [viewMode, setViewMode] = useState<"columns" | "list">("columns");
  const [addingDayIdx, setAddingDayIdx] = useState<number | null>(null);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<ActivityType>("attraction");
  const [newCost, setNewCost] = useState("");

  const days = trip.days || [];

  function togglePin(dayIdx: number, actId: string) {
    const updatedDays = days.map((day, dIdx) => {
      if (dIdx !== dayIdx) return day;
      return {
        ...day,
        activities: day.activities.map((act) =>
          act.id === actId ? { ...act, isPinned: !act.isPinned } : act,
        ),
      };
    });
    onTripUpdate({ ...trip, days: updatedDays });
  }

  function removeActivity(dayIdx: number, actId: string) {
    const updatedDays = days.map((day, dIdx) => {
      if (dIdx !== dayIdx) return day;
      return { ...day, activities: day.activities.filter((a) => a.id !== actId) };
    });
    onTripUpdate({ ...trip, days: updatedDays });
  }

  function updateActivity(dayIdx: number, actId: string, patch: Partial<Activity>) {
    const updatedDays = days.map((day, dIdx) => {
      if (dIdx !== dayIdx) return day;
      return {
        ...day,
        activities: day.activities.map((a) => (a.id === actId ? { ...a, ...patch } : a)),
      };
    });
    onTripUpdate({ ...trip, days: updatedDays });
  }

  function handleAddActivity(e: React.FormEvent, targetDayIdx: number) {
    e.preventDefault();
    if (!newName.trim() || !days[targetDayIdx]) return;
    const newAct: Activity = {
      id: `act-${Date.now()}`,
      dayId: days[targetDayIdx].id,
      name: newName.trim(),
      type: newType,
      cost: newCost ? Number(newCost) : 0,
      costCurrency: trip.currency,
      costStatus: "estimated",
      costSource: "User added",
      lastUpdated: new Date().toISOString(),
      hasConflict: false,
      isPinned: false,
      durationMins: 60,
      sortOrder: days[targetDayIdx].activities.length,
    };
    const updatedDays = days.map((d, idx) =>
      idx === targetDayIdx ? { ...d, activities: [...d.activities, newAct] } : d,
    );
    onTripUpdate({ ...trip, days: updatedDays });
    setNewName("");
    setNewCost("");
    setAddingDayIdx(null);
  }

  function renderDayColumn(day: Day, dIdx: number, isColumnMode: boolean) {
    const daySpend = day.activities.reduce(
      (s, a) => s + (a.actualCost ?? a.cost ?? 0) * (trip.numTravelers || 1),
      0,
    );
    const maxDailySpend = trip.preferences?.maxDailySpend;
    const overDailyLimit = Boolean(maxDailySpend && daySpend > maxDailySpend);
    const isActive = dIdx === activeDay;

    return (
      <div
        key={day.id}
        onClick={() => onDayChange(dIdx)}
        className={cn(
          "flex flex-col rounded-card border bg-canvas transition-colors",
          isColumnMode ? "w-[310px] sm:w-[330px] shrink-0 h-full" : "w-full",
          isActive ? "border-ink/30" : "border-line",
        )}
      >
        {/* Column Header */}
        <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2 bg-surface rounded-t-card">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: getDayColor(dIdx) }}
            />
            <div className="truncate">
              <div className="text-xs font-semibold text-ink">
                Day {day.dayNumber} · {formatShortDate(day.date)}
              </div>
              <div className="text-[11px] text-ink-secondary">
                {day.activities.length} stop{day.activities.length === 1 ? "" : "s"}
              </div>
            </div>
          </div>
          {daySpend > 0 && (
            <span className="text-xs font-medium text-ink-secondary shrink-0">
              {formatCurrency(daySpend, trip.currency)}
            </span>
          )}
        </div>

        {/* Daily limit warning */}
        {overDailyLimit && maxDailySpend && (
          <div className="mx-3 mt-3 p-2.5 rounded-[10px] status-estimated text-xs flex items-start gap-2">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>
              Day spend ({formatCurrency(daySpend, trip.currency)}) exceeds your{" "}
              {formatCurrency(maxDailySpend, trip.currency)} daily cap.
            </span>
          </div>
        )}

        {/* Activities */}
        <div className={cn("p-3 space-y-2", isColumnMode && "flex-1 overflow-y-auto")}>
          {day.activities.map((act, idx) => {
            const nextAct = day.activities[idx + 1];
            const leg = nextAct ? computeTravelLeg(act, nextAct) : null;
            return (
              <div key={act.id}>
                <ActivityCard
                  act={act}
                  idx={idx}
                  dayIdx={dIdx}
                  isSelected={selectedActivityId === act.id}
                  onSelect={(id) => {
                    onDayChange(dIdx);
                    onActivitySelect(id);
                  }}
                  onPin={togglePin}
                  onRemove={removeActivity}
                  onUpdate={updateActivity}
                  dayColor={getDayColor(dIdx)}
                  currency={trip.currency}
                  voteSummary={votes[act.id]}
                  onVote={onVote}
                />
                {leg && (
                  <div className="flex items-center gap-2 py-1.5 pl-4 text-[11px] text-ink-muted">
                    <div className="w-px h-3 bg-line ml-1.5" />
                    {leg.walk ? <Footprints size={12} /> : <Car size={12} />}
                    <span>
                      {leg.mins} min · {leg.km} km
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {day.activities.length === 0 && (
            <div className="py-8 text-center text-xs text-ink-muted">
              No activities scheduled for this day.
            </div>
          )}
        </div>

        {/* Add to trip at bottom of column */}
        <div className="p-3 border-t border-line">
          {addingDayIdx !== dIdx ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDayChange(dIdx);
                setAddingDayIdx(dIdx);
              }}
              className="w-full min-h-[40px] flex items-center justify-center gap-1.5 rounded-full border border-dashed border-line text-xs font-medium text-ink-secondary hover:border-ink/40 hover:text-ink transition-colors"
            >
              <Plus size={14} /> Add to trip
            </button>
          ) : (
            <form
              onSubmit={(e) => handleAddActivity(e, dIdx)}
              onClick={(e) => e.stopPropagation()}
              className="space-y-2"
            >
              <Input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Place or activity name"
                className="min-h-[38px] text-xs"
              />
              <div className="flex gap-2">
                <Select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as ActivityType)}
                  className="min-h-[38px] text-xs flex-1"
                >
                  <option value="attraction">Activity</option>
                  <option value="restaurant">Food</option>
                  <option value="hotel">Stay</option>
                  <option value="transport">Transit</option>
                  <option value="other">Other</option>
                </Select>
                <Input
                  type="number"
                  min="0"
                  value={newCost}
                  onChange={(e) => setNewCost(e.target.value)}
                  placeholder={trip.currency}
                  className="min-h-[38px] text-xs w-24"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAddingDayIdx(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Add
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-surface">
      {/* Toolbar: Day pills + View toggle + Re-optimise */}
      <div className="px-4 py-2.5 bg-canvas border-b border-line flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
          {days.map((day, idx) => (
            <button
              key={day.id}
              type="button"
              onClick={() => onDayChange(idx)}
              className={cn(
                "shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors min-h-[34px]",
                activeDay === idx
                  ? "bg-ink text-white"
                  : "bg-surface text-ink-secondary hover:text-ink border border-line",
              )}
            >
              Day {day.dayNumber}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden lg:inline-flex items-center rounded-full border border-line bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("columns")}
              aria-label="Column view"
              className={cn(
                "px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1",
                viewMode === "columns" ? "bg-ink text-white" : "text-ink-secondary",
              )}
            >
              <Columns3 size={13} /> Columns
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={cn(
                "px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1",
                viewMode === "list" ? "bg-ink text-white" : "text-ink-secondary",
              )}
            >
              <List size={13} /> List
            </button>
          </div>

          {onReoptimise && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onReoptimise}
              disabled={reoptimising}
            >
              <Sparkles size={13} className="text-accent" />
              {reoptimising ? "Optimising..." : "Re-optimise route"}
            </Button>
          )}
        </div>
      </div>

      {/* Desktop: Horizontal Day Columns OR Vertical List; Mobile: Vertical List for active day */}
      <div className="flex-1 overflow-hidden">
        {viewMode === "columns" ? (
          <>
            {/* Desktop horizontal scrolling day columns */}
            <div className="hidden lg:flex h-full overflow-x-auto p-4 gap-4 items-stretch">
              {days.map((day, dIdx) => renderDayColumn(day, dIdx, true))}
            </div>
            {/* Mobile vertical list for active day */}
            <div className="lg:hidden h-full overflow-y-auto p-3 space-y-3">
              {days[activeDay] && renderDayColumn(days[activeDay], activeDay, false)}
            </div>
          </>
        ) : (
          <div className="h-full overflow-y-auto p-4 space-y-4">
            {days.map((day, dIdx) => renderDayColumn(day, dIdx, false))}
          </div>
        )}
      </div>
    </div>
  );
}

function ActivityCard({
  act,
  idx,
  dayIdx,
  isSelected,
  onSelect,
  onPin,
  onRemove,
  onUpdate,
  dayColor,
  currency,
  voteSummary,
  onVote,
}: {
  act: Activity;
  idx: number;
  dayIdx: number;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
  onPin: (d: number, id: string) => void;
  onRemove: (d: number, id: string) => void;
  onUpdate: (d: number, id: string, patch: Partial<Activity>) => void;
  dayColor: string;
  currency: string;
  voteSummary?: ActivityVoteSummary;
  onVote?: (activityId: string, vote: 1 | -1) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(act.name);
  const [editStart, setEditStart] = useState(act.startTime || "09:00");
  const [editCost, setEditCost] = useState(String(act.cost ?? 0));
  const [editActualCost, setEditActualCost] = useState(
    act.actualCost !== undefined ? String(act.actualCost) : "",
  );
  const [editNotes, setEditNotes] = useState(act.notes || "");

  function saveEdit(e: React.FormEvent) {
    e.stopPropagation();
    e.preventDefault();
    onUpdate(dayIdx, act.id, {
      name: editName.trim() || act.name,
      startTime: editStart,
      cost: Number(editCost) || 0,
      actualCost: editActualCost !== "" ? Number(editActualCost) : undefined,
      notes: editNotes,
      costSource: "User edited",
      lastUpdated: new Date().toISOString(),
    });
    setEditing(false);
  }

  return (
    <div
      id={`activity-${act.id}`}
      onClick={() => !editing && onSelect(isSelected ? null : act.id)}
      className={cn(
        "rounded-card border p-3 transition-colors cursor-pointer bg-canvas",
        isSelected ? "border-accent ring-1 ring-accent/20" : "border-line hover:border-ink/30",
        act.hasConflict && "border-l-4 border-l-status-conflict",
      )}
    >
      <div className="flex items-start gap-2.5">
        {/* Neutral thumbnail placeholder with number badge */}
        <div className="relative w-10 h-10 rounded-[8px] bg-surface border border-line flex items-center justify-center text-ink-secondary shrink-0">
          <TypeIcon type={act.type} size={16} />
          <span
            className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full text-white text-[10px] font-semibold flex items-center justify-center border border-canvas"
            style={{ backgroundColor: dayColor }}
          >
            {idx + 1}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-0.5">
            <span className="text-[11px] font-medium text-ink-muted">
              {activityTypeLabel(act.type)}
            </span>
            <div className="flex items-center gap-1">
              {act.isPinned && (
                <Badge className="px-1.5 py-0 text-[10px] text-accent border-accent/30 bg-accent-soft">
                  Pinned
                </Badge>
              )}
              <StatusBadge status={act.costStatus} lastUpdated={act.lastUpdated} />
            </div>
          </div>

          <p className="text-sm font-medium text-ink leading-snug truncate">{act.name}</p>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5 text-xs text-ink-secondary">
            <span className="flex items-center gap-1">
              <Clock size={11} />
              {act.startTime || "--:--"}
              {act.endTime ? ` – ${act.endTime}` : ""}
              {act.durationMins ? ` (${act.durationMins}m)` : ""}
            </span>
            <span className="font-semibold text-ink">
              {act.actualCost !== undefined
                ? `Paid ${formatCurrency(act.actualCost, currency)}`
                : act.cost
                  ? formatCurrency(act.cost, currency)
                  : "Free"}
            </span>
          </div>

          {act.hasConflict && (
            <div className="mt-2 p-2 rounded-[8px] status-conflict text-[11px] flex items-start gap-1.5">
              <AlertTriangle size={12} className="shrink-0 mt-0.5" />
              <span>{act.conflictMessage || "Schedule conflict detected"}</span>
            </div>
          )}
        </div>
      </div>

      {/* Expanded details & actions */}
      {isSelected && !editing && (
        <div className="mt-3 pt-2.5 border-t border-line space-y-2">
          {act.description && (
            <p className="text-xs text-ink-secondary leading-relaxed">{act.description}</p>
          )}
          {act.address && (
            <p className="text-xs text-ink-muted flex items-center gap-1">
              <MapPin size={11} /> {act.address}
            </p>
          )}
          {act.notes && (
            <p className="text-xs text-ink bg-surface border border-line rounded-[8px] px-2.5 py-1.5">
              {act.notes}
            </p>
          )}
          {act.costSource && (
            <p className="text-[11px] text-ink-muted">
              Source: {act.costSource} · {new Date(act.lastUpdated).toLocaleDateString()}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPin(dayIdx, act.id);
              }}
              className={cn(
                "inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border transition-colors min-h-[32px]",
                act.isPinned
                  ? "bg-accent-soft border-accent/40 text-accent"
                  : "border-line text-ink-secondary hover:text-ink",
              )}
            >
              <Pin size={12} /> {act.isPinned ? "Pinned" : "Pin"}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditing(true);
              }}
              className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border border-line text-ink-secondary hover:text-ink transition-colors min-h-[32px]"
            >
              <Pencil size={12} /> Edit
            </button>
            {onVote && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onVote(act.id, 1);
                  }}
                  aria-label="Upvote activity"
                  className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full border border-line text-ink-secondary hover:text-ink min-h-[32px]"
                >
                  <ThumbsUp size={12} /> {voteSummary?.upvotes || 0}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onVote(act.id, -1);
                  }}
                  aria-label="Downvote activity"
                  className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full border border-line text-ink-secondary hover:text-ink min-h-[32px]"
                >
                  <ThumbsDown size={12} /> {voteSummary?.downvotes || 0}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove(dayIdx, act.id);
              }}
              aria-label="Remove activity"
              className="ml-auto inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border border-line text-status-conflict hover:bg-status-conflict-bg transition-colors min-h-[32px]"
            >
              <Trash2 size={12} /> Remove
            </button>
          </div>
        </div>
      )}

      {/* Inline edit form */}
      {editing && (
        <form
          onSubmit={saveEdit}
          onClick={(e) => e.stopPropagation()}
          className="mt-3 pt-2.5 border-t border-line space-y-2"
        >
          <Input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="min-h-[36px] text-xs"
            placeholder="Activity name"
          />
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] text-ink-muted mb-0.5">Start</label>
              <Input
                type="time"
                value={editStart}
                onChange={(e) => setEditStart(e.target.value)}
                className="min-h-[36px] text-xs px-2"
              />
            </div>
            <div>
              <label className="block text-[10px] text-ink-muted mb-0.5">
                Est. ({currency})
              </label>
              <Input
                type="number"
                min="0"
                value={editCost}
                onChange={(e) => setEditCost(e.target.value)}
                className="min-h-[36px] text-xs px-2"
              />
            </div>
            <div>
              <label className="block text-[10px] text-ink-muted mb-0.5">
                Actual ({currency})
              </label>
              <Input
                type="number"
                min="0"
                value={editActualCost}
                onChange={(e) => setEditActualCost(e.target.value)}
                placeholder="Spent"
                className="min-h-[36px] text-xs px-2"
              />
            </div>
          </div>
          <Input
            type="text"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Notes"
            className="min-h-[36px] text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditing(false)}
            >
              <X size={12} /> Cancel
            </Button>
            <Button type="submit" size="sm">
              <Check size={12} /> Save
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
