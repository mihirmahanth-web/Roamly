"use client";

import type { Trip, Activity, ActivityType, ActivityVoteSummary } from "@/types";
import {
  formatShortDate,
  activityTypeIcon,
  statusLabel,
  statusColor,
  cn,
  formatCurrency,
  getDayColor,
} from "@/lib/utils";
import {
  Pin,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Trash2,
  Clock,
  DollarSign,
  Pencil,
  Check,
  X,
  Sparkles,
  Plus,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import { useState } from "react";
import CostBreakdownPanel from "@/components/cost/CostBreakdownPanel";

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
  const [showCost, setShowCost] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<ActivityType>("attraction");
  const [newCost, setNewCost] = useState("");
  const days = trip.days || [];

  const totalActualSpent = days.reduce(
    (sum, d) =>
      sum +
      d.activities.reduce(
        (s, a) => s + (a.actualCost !== undefined ? a.actualCost * (trip.numTravelers || 1) : 0),
        0,
      ),
    0,
  );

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

  function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !days[activeDay]) return;
    const newAct: Activity = {
      id: `act-${Date.now()}`,
      dayId: days[activeDay].id,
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
      sortOrder: days[activeDay].activities.length,
    };
    const updatedDays = days.map((d, idx) =>
      idx === activeDay ? { ...d, activities: [...d.activities, newAct] } : d,
    );
    onTripUpdate({ ...trip, days: updatedDays });
    setNewName("");
    setNewCost("");
    setShowAddForm(false);
  }

  const currentDay = days[activeDay];
  const currentDaySpend = currentDay
    ? currentDay.activities.reduce(
        (s, a) => s + (a.actualCost ?? a.cost ?? 0) * (trip.numTravelers || 1),
        0,
      )
    : 0;
  const maxDailySpend = trip.preferences?.maxDailySpend;
  const overDailyLimit = Boolean(maxDailySpend && currentDaySpend > maxDailySpend);

  return (
    <div className="flex flex-col h-full">
      {/* Day tabs */}
      <div className="flex gap-1 p-3 overflow-x-auto shrink-0 border-b border-sand-100 bg-sand-50">
        {days.map((day, idx) => (
          <button
            key={day.id}
            onClick={() => onDayChange(idx)}
            className={cn(
              "shrink-0 flex flex-col items-center px-3 py-2 rounded-lg text-xs font-semibold transition-all min-w-[52px]",
              activeDay === idx
                ? "text-white shadow-sm"
                : "text-ocean-900/60 hover:bg-white hover:text-ocean-900",
            )}
            style={activeDay === idx ? { backgroundColor: getDayColor(idx) } : {}}
          >
            <span>Day {day.dayNumber}</span>
            <span className="font-normal opacity-80 mt-0.5">
              {formatShortDate(day.date).split(",")[0]}
            </span>
          </button>
        ))}
      </div>

      {/* Cost breakdown toggle */}
      <button
        onClick={() => setShowCost(!showCost)}
        className="flex items-center justify-between px-4 py-3 border-b border-sand-100 hover:bg-sand-50 transition-colors"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <DollarSign size={16} className="text-teal-500" />
          <span className="text-sm font-semibold text-ocean-900">
            Est: {formatCurrency(trip.costBreakdown?.total || 0, trip.currency)}
          </span>
          {totalActualSpent > 0 && (
            <span className="text-xs font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
              Logged: {formatCurrency(totalActualSpent, trip.currency)}
            </span>
          )}
          <span className="text-xs text-ocean-900/40 font-normal">· Breakdown</span>
        </div>
        {showCost ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {showCost && trip.costBreakdown && (
        <CostBreakdownPanel
          breakdown={trip.costBreakdown}
          currency={trip.currency}
          trip={trip}
          onTripUpdate={onTripUpdate}
        />
      )}

      {/* Daily limit warning */}
      {overDailyLimit && maxDailySpend && (
        <div className="mx-4 mt-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-800">
          <AlertTriangle size={14} className="shrink-0 text-amber-600" />
          <span>
            Day {currentDay?.dayNumber} spend ({formatCurrency(currentDaySpend, trip.currency)}) exceeds your daily cap of{" "}
            {formatCurrency(maxDailySpend, trip.currency)}.
          </span>
        </div>
      )}

      {/* Activities for active day */}
      <div className="flex-1 overflow-y-auto">
        {currentDay ? (
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="text-xs font-medium text-ocean-900/40 uppercase tracking-wide">
                {formatShortDate(currentDay.date)} · {currentDay.activities.length} activities
              </div>
              {onReoptimise && currentDay.activities.length > 1 && (
                <button
                  onClick={onReoptimise}
                  disabled={reoptimising}
                  className="flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 bg-teal-50 hover:bg-teal-100 px-2.5 py-1 rounded-lg transition-colors disabled:opacity-50"
                >
                  <Sparkles size={12} />
                  {reoptimising ? "Optimising…" : "Re-optimise route"}
                </button>
              )}
            </div>

            <div className="space-y-3">
              {currentDay.activities.map((act, idx) => (
                <ActivityCard
                  key={act.id}
                  act={act}
                  idx={idx}
                  dayIdx={activeDay}
                  isSelected={selectedActivityId === act.id}
                  onSelect={onActivitySelect}
                  onPin={togglePin}
                  onRemove={removeActivity}
                  onUpdate={updateActivity}
                  dayColor={getDayColor(activeDay)}
                  currency={trip.currency}
                  voteSummary={votes[act.id]}
                  onVote={onVote}
                />
              ))}
            </div>

            {currentDay.activities.length === 0 && (
              <div className="py-10 text-center">
                <p className="text-4xl mb-3">📅</p>
                <p className="text-sm text-ocean-900/40">No activities for this day</p>
              </div>
            )}

            {/* Add activity inline */}
            <div className="mt-4">
              {!showAddForm ? (
                <button
                  onClick={() => setShowAddForm(true)}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-dashed border-sand-300 text-xs font-semibold text-ocean-900/60 hover:border-coral-300 hover:text-coral-500 transition-colors"
                >
                  <Plus size={14} /> Add activity
                </button>
              ) : (
                <form
                  onSubmit={handleAddActivity}
                  className="p-3 rounded-xl border border-sand-200 bg-sand-50 space-y-2"
                >
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Activity or restaurant name…"
                    className="w-full px-3 py-2 rounded-lg border border-sand-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-coral-300"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newType}
                      onChange={(e) => setNewType(e.target.value as ActivityType)}
                      className="px-2 py-1.5 rounded-lg border border-sand-200 text-xs bg-white"
                    >
                      <option value="attraction">Attraction</option>
                      <option value="restaurant">Restaurant</option>
                      <option value="hotel">Hotel</option>
                      <option value="transport">Transport</option>
                      <option value="other">Other</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      value={newCost}
                      onChange={(e) => setNewCost(e.target.value)}
                      placeholder={`Est. cost (${trip.currency})`}
                      className="flex-1 px-2 py-1.5 rounded-lg border border-sand-200 text-xs bg-white"
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="text-xs px-3 py-1.5 text-ocean-900/60 hover:text-ocean-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="text-xs font-semibold bg-coral-400 hover:bg-coral-500 text-white px-3 py-1.5 rounded-lg"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-ocean-900/40 text-sm">No days yet</div>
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
      className={cn(
        "relative rounded-xl border transition-all duration-200 cursor-pointer",
        isSelected
          ? "border-coral-300 shadow-md bg-coral-50"
          : "border-sand-200 hover:border-sand-300 hover:shadow-sm bg-white",
        act.hasConflict ? "border-l-4 border-l-red-400" : "",
      )}
      style={isSelected ? { borderLeftColor: dayColor, borderLeftWidth: "4px" } : {}}
      onClick={() => !editing && onSelect(isSelected ? null : act.id)}
    >
      {/* Top row */}
      <div className="flex items-start gap-3 p-3">
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5"
          style={{ backgroundColor: dayColor }}
        >
          {idx + 1}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ocean-900 leading-tight truncate">
                {activityTypeIcon(act.type)} {act.name}
                {act.isPinned && <span className="ml-1.5 text-xs text-teal-600">📌</span>}
              </p>
              {act.startTime && (
                <p className="text-xs text-ocean-900/50 mt-0.5 flex items-center gap-1">
                  <Clock size={11} />
                  {act.startTime}
                  {act.endTime ? ` – ${act.endTime}` : ""}
                  {act.durationMins && ` · ${act.durationMins}min`}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {act.actualCost !== undefined ? (
                <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
                  Paid: {formatCurrency(act.actualCost, currency)}
                </span>
              ) : (
                act.cost !== undefined &&
                act.cost > 0 && (
                  <span className="text-xs font-semibold text-ocean-900">
                    {formatCurrency(act.cost, currency)}
                  </span>
                )
              )}
              {act.costStatus && (
                <span className={cn("text-xs px-1.5 py-0.5 rounded font-medium", statusColor(act.costStatus))}>
                  {statusLabel(act.costStatus)}
                </span>
              )}
            </div>
          </div>

          {act.hasConflict && (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600 bg-red-50 rounded-lg px-2 py-1">
              <AlertTriangle size={12} />
              {act.conflictMessage || "Schedule conflict detected"}
            </div>
          )}
        </div>
      </div>

      {/* Expanded details */}
      {isSelected && !editing && (
        <div className="px-3 pb-3 border-t border-sand-100 pt-2 mt-1">
          {act.description && (
            <p className="text-xs text-ocean-900/70 mb-2 leading-relaxed">{act.description}</p>
          )}
          {act.address && <p className="text-xs text-ocean-900/50 mb-2">📍 {act.address}</p>}
          {act.notes && (
            <p className="text-xs text-teal-700 bg-teal-50 rounded px-2 py-1 mb-2">💡 {act.notes}</p>
          )}
          {act.rating && <p className="text-xs text-ocean-900/60 mb-2">⭐ {act.rating}/5</p>}
          {act.costSource && (
            <p className="text-xs text-ocean-900/40">
              Source: {act.costSource} · {new Date(act.lastUpdated).toLocaleDateString()}
            </p>
          )}

          <div className="flex flex-wrap gap-2 mt-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPin(dayIdx, act.id);
              }}
              className={cn(
                "flex items-center gap-1 text-xs px-2 py-1 rounded-lg border transition-colors",
                act.isPinned
                  ? "bg-teal-50 border-teal-200 text-teal-700"
                  : "border-sand-200 text-ocean-900/50 hover:border-teal-200 hover:text-teal-600",
              )}
            >
              <Pin size={12} /> {act.isPinned ? "Pinned" : "Pin"}
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setEditing(true);
              }}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-sand-200 text-ocean-900/60 hover:border-coral-300 hover:text-coral-600 transition-colors"
            >
              <Pencil size={12} /> Edit / Log expense
            </button>
            {onVote && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onVote(act.id, 1);
                  }}
                  className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-sand-200 text-ocean-900/60 hover:border-teal-300 hover:text-teal-700 transition-colors"
                  title="Vote up"
                >
                  <ThumbsUp size={12} /> {voteSummary?.upvotes || 0}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onVote(act.id, -1);
                  }}
                  className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-sand-200 text-ocean-900/60 hover:border-red-300 hover:text-red-600 transition-colors"
                  title="Vote down"
                >
                  <ThumbsDown size={12} /> {voteSummary?.downvotes || 0}
                </button>
              </>
            )}
            {act.externalUrl && (
              <a
                href={act.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-sand-200 text-ocean-900/50 hover:border-coral-200 hover:text-coral-600 transition-colors"
              >
                Book →
              </a>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove(dayIdx, act.id);
              }}
              className="ml-auto flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-red-100 text-red-400 hover:bg-red-50 hover:border-red-200 transition-colors"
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
          className="px-3 pb-3 border-t border-sand-100 pt-2 mt-1 space-y-2 bg-white rounded-b-xl"
        >
          <input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-sand-200 text-xs"
            placeholder="Activity name"
          />
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] text-ocean-900/50 mb-0.5">Start</label>
              <input
                type="time"
                value={editStart}
                onChange={(e) => setEditStart(e.target.value)}
                className="w-full px-2 py-1 rounded-lg border border-sand-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] text-ocean-900/50 mb-0.5">Est. ({currency})</label>
              <input
                type="number"
                min="0"
                value={editCost}
                onChange={(e) => setEditCost(e.target.value)}
                className="w-full px-2 py-1 rounded-lg border border-sand-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] text-teal-700 mb-0.5">Actual ({currency})</label>
              <input
                type="number"
                min="0"
                value={editActualCost}
                onChange={(e) => setEditActualCost(e.target.value)}
                placeholder="Spent"
                className="w-full px-2 py-1 rounded-lg border border-teal-200 text-xs"
              />
            </div>
          </div>
          <input
            type="text"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Notes…"
            className="w-full px-2.5 py-1.5 rounded-lg border border-sand-200 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border border-sand-200 text-ocean-900/60"
            >
              <X size={12} /> Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-teal-500 text-white"
            >
              <Check size={12} /> Save
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
