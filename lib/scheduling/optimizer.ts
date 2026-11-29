import type { Activity, Day } from "@/types";

interface DistanceMatrix {
  durations: number[][]; // seconds
  distances: number[][]; // metres
}

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function haversineMetres(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildHaversineMatrix(activities: Activity[]): DistanceMatrix {
  const n = activities.length;
  const distances: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  const durations: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const a = activities[i];
      const b = activities[j];
      if (a.lat != null && a.lng != null && b.lat != null && b.lng != null) {
        const dist = haversineMetres(a.lat, a.lng, b.lat, b.lng);
        distances[i][j] = dist;
        const speedMps = dist < 1200 ? 1.25 : 7.8;
        durations[i][j] = Math.round(dist / speedMps);
      } else {
        distances[i][j] = 2000;
        durations[i][j] = 600;
      }
    }
  }
  return { distances, durations };
}

async function fetchOSRMMatrix(activities: Activity[]): Promise<DistanceMatrix> {
  const allHaveCoords = activities.every((a) => a.lat != null && a.lng != null);
  if (!allHaveCoords || activities.length < 2) {
    return buildHaversineMatrix(activities);
  }

  try {
    const coords = activities.map((a) => `${a.lng},${a.lat}`).join(";");
    const url = `https://router.project-osrm.org/table/v1/driving/${coords}?annotations=duration,distance`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal, next: { revalidate: 3600 } });
    clearTimeout(timeout);

    if (!res.ok) throw new Error("OSRM failed");
    const data = await res.json();
    if (!Array.isArray(data.durations) || !Array.isArray(data.distances)) {
      throw new Error("Invalid OSRM payload");
    }
    return { durations: data.durations, distances: data.distances };
  } catch {
    return buildHaversineMatrix(activities);
  }
}

function twoOptImprove(order: number[], durations: number[][]): number[] {
  if (order.length < 4) return order;
  const best = [...order];
  let improved = true;
  let guard = 0;

  while (improved && guard < 50) {
    improved = false;
    guard++;
    for (let i = 0; i < best.length - 2; i++) {
      for (let j = i + 2; j < best.length; j++) {
        if (i === 0 && j === best.length - 1) continue;
        const a = best[i];
        const b = best[i + 1];
        const c = best[j];
        const d = best[j + 1];
        const currentCost =
          durations[a][b] + (d !== undefined ? durations[c][d] : 0);
        const swappedCost =
          durations[a][c] + (d !== undefined ? durations[b][d] : 0);
        if (swappedCost + 1 < currentCost) {
          const reversed = best.slice(i + 1, j + 1).reverse();
          best.splice(i + 1, j - i, ...reversed);
          improved = true;
        }
      }
    }
  }
  return best;
}

function nearestNeighbourWithTwoOpt(activities: Activity[], matrix: DistanceMatrix): Activity[] {
  const n = activities.length;
  if (n <= 2) return activities;

  const visited = new Set<number>([0]);
  const order: number[] = [0];
  let current = 0;

  while (order.length < n) {
    let nearest = -1;
    let minDist = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited.has(i)) {
        const dur = matrix.durations[current]?.[i] ?? Infinity;
        if (dur < minDist) {
          minDist = dur;
          nearest = i;
        }
      }
    }
    if (nearest === -1) break;
    visited.add(nearest);
    order.push(nearest);
    current = nearest;
  }

  const improvedOrder = twoOptImprove(order, matrix.durations);
  return improvedOrder.map((idx) => activities[idx]);
}

/**
 * Reorder activities in a day by proximity & travel time while preserving
 * user-pinned activities in their exact slot positions.
 * Also recalculates sequential start/end times and validates opening hours.
 */
export async function optimiseDayOrder(day: Day): Promise<Activity[]> {
  const acts = [...day.activities];
  if (acts.length === 0) return acts;

  const pinnedSlots = new Map<number, Activity>();
  const unpinnedWithCoords: Activity[] = [];
  const unpinnedNoCoords: Activity[] = [];

  acts.forEach((act, idx) => {
    if (act.isPinned) {
      pinnedSlots.set(idx, act);
    } else if (act.lat != null && act.lng != null) {
      unpinnedWithCoords.push(act);
    } else {
      unpinnedNoCoords.push(act);
    }
  });

  const matrix =
    unpinnedWithCoords.length > 1
      ? await fetchOSRMMatrix(unpinnedWithCoords)
      : buildHaversineMatrix(unpinnedWithCoords);

  const optimisedUnpinned = [
    ...nearestNeighbourWithTwoOpt(unpinnedWithCoords, matrix),
    ...unpinnedNoCoords,
  ];

  const merged: Activity[] = [];
  let uIdx = 0;
  for (let i = 0; i < acts.length; i++) {
    const pinned = pinnedSlots.get(i);
    if (pinned) {
      merged.push(pinned);
    } else if (uIdx < optimisedUnpinned.length) {
      merged.push(optimisedUnpinned[uIdx++]);
    }
  }
  while (uIdx < optimisedUnpinned.length) {
    merged.push(optimisedUnpinned[uIdx++]);
  }

  const fullMatrix = await fetchOSRMMatrix(merged);
  const scheduled = assignSequentialTimes(merged, fullMatrix);
  return detectConflicts(scheduled, day.date);
}

function assignSequentialTimes(activities: Activity[], matrix: DistanceMatrix): Activity[] {
  let cursorMins = 9 * 60;

  return activities.map((act, idx) => {
    const duration = act.durationMins || 60;
    const prev = idx > 0 ? activities[idx - 1] : null;
    const travelSecs = prev ? matrix.durations[idx - 1]?.[idx] ?? 600 : 0;
    const travelMins = idx > 0 ? Math.max(10, Math.ceil(travelSecs / 300) * 5) : 0;

    if (act.isPinned && act.startTime) {
      const pinnedStart = timeToMinutes(act.startTime);
      const pinnedEnd = act.endTime ? timeToMinutes(act.endTime) : pinnedStart + duration;
      cursorMins = Math.max(cursorMins, pinnedEnd);
      return {
        ...act,
        sortOrder: idx,
        startTime: act.startTime,
        endTime: act.endTime || minutesToTime(pinnedEnd),
      };
    }

    const startMins = idx === 0 && act.startTime ? timeToMinutes(act.startTime) : cursorMins + travelMins;
    const endMins = startMins + duration;
    cursorMins = endMins;

    return {
      ...act,
      sortOrder: idx,
      startTime: minutesToTime(startMins),
      endTime: minutesToTime(endMins),
    };
  });
}

function validateOpeningHours(act: Activity, dayDate?: string): string | null {
  if (!act.openingHours || !dayDate) return null;
  const parsedDate = new Date(dayDate);
  if (Number.isNaN(parsedDate.getTime())) return null;

  const dayKey = DAY_KEYS[parsedDate.getDay()];
  const hours = act.openingHours[dayKey] || act.openingHours[dayKey.toUpperCase()];
  if (!hours) return null;

  const normalized = hours.trim().toLowerCase();
  if (normalized === "closed") {
    return `Closed on ${dayKey.toUpperCase()}`;
  }
  if (normalized === "24/7" || normalized === "open 24 hours") {
    return null;
  }

  const match = normalized.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
  if (!match || !act.startTime) return null;

  const openMins = timeToMinutes(match[1]);
  const closeMins = timeToMinutes(match[2]);
  const actStart = timeToMinutes(act.startTime);
  const actEnd = act.endTime ? timeToMinutes(act.endTime) : actStart + (act.durationMins || 60);

  if (actStart < openMins) {
    return `Scheduled at ${act.startTime}, before opening (${match[1]})`;
  }
  if (closeMins > openMins && actEnd > closeMins) {
    return `Ends at ${minutesToTime(actEnd)}, after closing (${match[2]})`;
  }
  return null;
}

/**
 * Detect scheduling conflicts: overlapping times and opening-hour violations.
 */
export function detectConflicts(activities: Activity[], dayDate?: string): Activity[] {
  return activities.map((act, i) => {
    const reasons: string[] = [];

    if (i > 0) {
      const prev = activities[i - 1];
      if (prev.endTime && act.startTime) {
        const prevEnd = timeToMinutes(prev.endTime);
        const actStart = timeToMinutes(act.startTime);
        if (actStart < prevEnd) {
          reasons.push(`Starts at ${act.startTime} before previous ends (${prev.endTime})`);
        }
      }
    }

    const hoursIssue = validateOpeningHours(act, dayDate);
    if (hoursIssue) {
      reasons.push(hoursIssue);
    }

    return {
      ...act,
      hasConflict: reasons.length > 0,
      conflictMessage: reasons.length > 0 ? reasons.join(" · ") : undefined,
    };
  });
}

export function getDaySpend(day: Day, numTravelers = 1): number {
  return day.activities.reduce(
    (sum, act) => sum + ((act.actualCost ?? act.cost ?? 0) * numTravelers),
    0,
  );
}
