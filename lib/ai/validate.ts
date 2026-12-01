import type { Activity, ActivityType, DataStatus, Day } from "@/types";

const VALID_TYPES = new Set<ActivityType>([
  "attraction",
  "restaurant",
  "hotel",
  "transport",
  "other",
]);

const VALID_STATUSES = new Set<DataStatus>(["live", "estimated", "unavailable"]);

const EMOJI_STRIP_REGEX =
  /(?:(?![\u00A9\u00AE\u2122])\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]|\uFE0F)/gu;

export function stripEmoji(text: string): string {
  return text.replace(EMOJI_STRIP_REGEX, "").replace(/\s{2,}/g, " ").trim();
}

export function sanitizeActivityType(raw: unknown): ActivityType {
  const s = String(raw || "attraction").toLowerCase() as ActivityType;
  return VALID_TYPES.has(s) ? s : "attraction";
}

export function sanitizeCostStatus(raw: unknown): DataStatus {
  const s = String(raw || "estimated").toLowerCase() as DataStatus;
  return VALID_STATUSES.has(s) ? s : "estimated";
}

export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

/**
 * Validate AI-returned days from the assistant and guarantee that all
 * user-pinned activities from the original trip are preserved.
 */
export function validateAndMergeAssistantDays(
  originalDays: Day[],
  aiDays: unknown[],
  defaultCurrency = "USD",
): Day[] {
  return originalDays.map((origDay, dIdx) => {
    const aiDay = (aiDays[dIdx] as Record<string, unknown> | undefined) || {};
    const rawActs = Array.isArray(aiDay.activities)
      ? (aiDay.activities as Array<Record<string, unknown>>)
      : [];

    const sanitizedActs: Activity[] = rawActs.map((act, aIdx) => {
      const lat = typeof act.lat === "number" && Number.isFinite(act.lat) ? act.lat : undefined;
      const lng = typeof act.lng === "number" && Number.isFinite(act.lng) ? act.lng : undefined;
      const cost =
        typeof act.cost === "number" && Number.isFinite(act.cost) && act.cost >= 0
          ? act.cost
          : 0;
      const durationMins =
        typeof act.durationMins === "number" &&
        Number.isFinite(act.durationMins) &&
        act.durationMins >= 10
          ? Math.min(720, Math.round(act.durationMins))
          : 60;

      return {
        id: typeof act.id === "string" && act.id ? act.id : `act-${dIdx + 1}-${aIdx + 1}`,
        dayId: origDay.id,
        name:
          typeof act.name === "string" && stripEmoji(act.name)
            ? stripEmoji(act.name)
            : "Activity",
        type: sanitizeActivityType(act.type),
        description:
          typeof act.description === "string" ? stripEmoji(act.description) : undefined,
        address: typeof act.address === "string" ? stripEmoji(act.address) : undefined,
        lat,
        lng,
        startTime: typeof act.startTime === "string" ? act.startTime : undefined,
        endTime: typeof act.endTime === "string" ? act.endTime : undefined,
        durationMins,
        cost,
        actualCost:
          typeof act.actualCost === "number" && Number.isFinite(act.actualCost)
            ? act.actualCost
            : undefined,
        costCurrency:
          typeof act.costCurrency === "string" && act.costCurrency
            ? act.costCurrency
            : defaultCurrency,
        costStatus: sanitizeCostStatus(act.costStatus),
        costSource: typeof act.costSource === "string" ? act.costSource : "AI assistant",
        lastUpdated: new Date().toISOString(),
        openingHours:
          act.openingHours && typeof act.openingHours === "object"
            ? (act.openingHours as Record<string, string>)
            : undefined,
        hasConflict: false,
        isPinned: Boolean(act.isPinned),
        externalUrl: typeof act.externalUrl === "string" ? act.externalUrl : undefined,
        rating: typeof act.rating === "number" ? act.rating : undefined,
        sortOrder: aIdx,
        notes: typeof act.notes === "string" ? stripEmoji(act.notes) : undefined,
      };
    });

    // Guarantee any pinned activity from origDay is preserved even if AI dropped it
    const returnedIds = new Set(sanitizedActs.map((a) => a.id));
    const missingPinned = origDay.activities.filter((a) => a.isPinned && !returnedIds.has(a.id));

    return {
      ...origDay,
      activities: [...missingPinned, ...sanitizedActs],
    };
  });
}
