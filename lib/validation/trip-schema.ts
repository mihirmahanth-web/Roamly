import { z } from "zod";

const FORBIDDEN_TOP_LEVEL_KEYS = ["guestTokenHash", "shareRevokedAt", "shareExpiresAt"] as const;
const FORBIDDEN_NESTED_KEYS = [
  "userId",
  "guestTokenHash",
  "shareToken",
  "shareRevokedAt",
  "shareExpiresAt",
] as const;

export const ActivityInputSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  dayId: z.string().min(1).max(100).optional(),
  name: z.string().min(1).max(200),
  type: z.enum(["attraction", "restaurant", "hotel", "transport", "other"]).default("attraction"),
  description: z.string().max(2000).nullish(),
  address: z.string().max(500).nullish(),
  lat: z.number().finite().min(-90).max(90).nullish(),
  lng: z.number().finite().min(-180).max(180).nullish(),
  startTime: z.string().max(32).nullish(),
  endTime: z.string().max(32).nullish(),
  durationMins: z.number().int().min(0).max(1440).nullish(),
  cost: z.number().finite().min(0).max(10_000_000).nullish(),
  actualCost: z.number().finite().min(0).max(10_000_000).nullish(),
  costCurrency: z.string().regex(/^[A-Z]{3}$/).default("USD"),
  costStatus: z.enum(["live", "estimated", "unavailable"]).default("estimated"),
  costSource: z.string().max(200).nullish(),
  lastUpdated: z.string().max(64).optional(),
  openingHours: z.record(z.string().max(32), z.string().max(100)).nullish(),
  hasConflict: z.boolean().default(false),
  conflictMessage: z.string().max(500).nullish(),
  isPinned: z.boolean().default(false),
  externalUrl: z.string().max(1000).nullish(),
  imageUrl: z.string().max(1000).nullish(),
  rating: z.number().finite().min(0).max(5).nullish(),
  sortOrder: z.number().int().min(0).max(500).default(0),
  notes: z.string().max(2000).nullish(),
});

export const DayInputSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  tripId: z.string().min(1).max(100).optional(),
  dayNumber: z.number().int().min(1).max(31),
  date: z.string().min(1).max(64),
  notes: z.string().max(2000).nullish(),
  activities: z.array(ActivityInputSchema).max(50).default([]),
});

export const CostBreakdownInputSchema = z.object({
  id: z.string().max(100).optional(),
  tripId: z.string().max(100).optional(),
  transport: z.number().finite().min(0).max(10_000_000).default(0),
  accommodation: z.number().finite().min(0).max(10_000_000).default(0),
  localTravel: z.number().finite().min(0).max(10_000_000).default(0),
  sightseeing: z.number().finite().min(0).max(10_000_000).default(0),
  food: z.number().finite().min(0).max(10_000_000).default(0),
  contingency: z.number().finite().min(0).max(10_000_000).default(0),
  total: z.number().finite().min(0).max(100_000_000).default(0),
  currency: z.string().regex(/^[A-Z]{3}$/).default("USD"),
  calculatedAt: z.string().max(64).optional(),
});

export const CreateTripSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  origin: z.string().min(1).max(160),
  originLat: z.number().finite().min(-90).max(90).optional(),
  originLng: z.number().finite().min(-180).max(180).optional(),
  destination: z.string().min(1).max(160),
  destLat: z.number().finite().min(-90).max(90).optional(),
  destLng: z.number().finite().min(-180).max(180).optional(),
  startDate: z.string().min(1).max(64),
  endDate: z.string().min(1).max(64),
  budget: z.number().finite().nonnegative().max(10_000_000),
  currency: z.string().regex(/^[A-Z]{3}$/).default("USD"),
  numTravelers: z.number().int().min(1).max(50).default(1),
  preferences: z.record(z.string(), z.unknown()).optional(),
  days: z.array(DayInputSchema).max(31).optional(),
  costBreakdown: CostBreakdownInputSchema.optional(),
});

export const PatchTripSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  budget: z.number().finite().nonnegative().max(10_000_000).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  numTravelers: z.number().int().min(1).max(50).optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
  days: z.array(DayInputSchema).max(31).optional(),
  costBreakdown: CostBreakdownInputSchema.optional(),
  expectedVersion: z.number().int().positive().optional(),
  changeSummary: z.string().max(300).optional(),
});

function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/**
 * Reject payloads that explicitly attempt to supply internal ownership or
 * share-security fields on top-level or nested day/activity objects.
 */
export function hasForbiddenSecurityFields(raw: unknown): boolean {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const record = raw as Record<string, unknown>;
  for (const key of FORBIDDEN_TOP_LEVEL_KEYS) {
    if (hasOwn(record, key)) return true;
  }
  if (Array.isArray(record.days)) {
    for (const day of record.days) {
      if (!day || typeof day !== "object" || Array.isArray(day)) continue;
      const dayRec = day as Record<string, unknown>;
      for (const key of FORBIDDEN_NESTED_KEYS) {
        if (hasOwn(dayRec, key)) return true;
      }
      if (Array.isArray(dayRec.activities)) {
        for (const act of dayRec.activities) {
          if (!act || typeof act !== "object" || Array.isArray(act)) continue;
          const actRec = act as Record<string, unknown>;
          for (const key of FORBIDDEN_NESTED_KEYS) {
            if (hasOwn(actRec, key)) return true;
          }
        }
      }
    }
  }
  return false;
}
