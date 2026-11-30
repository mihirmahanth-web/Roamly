import { v4 as uuidv4 } from "uuid";
import { hasDatabase, prisma } from "./prisma";
import type { Activity, CostBreakdown, Day, DataStatus, ActivityType, TravelPreferences, Trip } from "@/types";

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
}

const globalStore = globalThis as unknown as {
  roamlyUsers?: Map<string, StoredUser>;
  roamlyTrips?: Map<string, Trip>;
};

const memUsers = (globalStore.roamlyUsers ??= new Map<string, StoredUser>());
const memTrips = (globalStore.roamlyTrips ??= new Map<string, Trip>());

// ─── Users ───────────────────────────────────────────────────────────────────

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const normalized = email.trim().toLowerCase();
  if (hasDatabase()) {
    const user = await prisma.user.findUnique({ where: { email: normalized } });
    if (!user || !user.passwordHash) return null;
    return {
      id: user.id,
      email: user.email,
      name: user.name || user.email.split("@")[0],
      passwordHash: user.passwordHash,
    };
  }
  return Array.from(memUsers.values()).find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function createUser(input: {
  email: string;
  name: string;
  passwordHash: string;
}): Promise<StoredUser> {
  const normalized = input.email.trim().toLowerCase();
  if (hasDatabase()) {
    const created = await prisma.user.create({
      data: {
        email: normalized,
        name: input.name,
        passwordHash: input.passwordHash,
      },
    });
    return {
      id: created.id,
      email: created.email,
      name: created.name || normalized.split("@")[0],
      passwordHash: created.passwordHash || input.passwordHash,
    };
  }
  const user: StoredUser = {
    id: uuidv4(),
    email: normalized,
    name: input.name,
    passwordHash: input.passwordHash,
  };
  memUsers.set(user.id, user);
  return user;
}

// ─── Trips ───────────────────────────────────────────────────────────────────

function mapPrismaTrip(row: {
  id: string;
  userId: string | null;
  shareToken: string;
  title: string;
  origin: string;
  originLat: number | null;
  originLng: number | null;
  destination: string;
  destLat: number | null;
  destLng: number | null;
  startDate: Date;
  endDate: Date;
  budget: number;
  currency: string;
  numTravelers: number;
  preferences: unknown;
  status: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  days: Array<{
    id: string;
    tripId: string;
    dayNumber: number;
    date: Date;
    notes: string | null;
    activities: Array<{
      id: string;
      dayId: string;
      name: string;
      type: string;
      description: string | null;
      address: string | null;
      lat: number | null;
      lng: number | null;
      startTime: string | null;
      endTime: string | null;
      durationMins: number | null;
      cost: number | null;
      actualCost: number | null;
      costCurrency: string;
      costStatus: string;
      costSource: string | null;
      lastUpdated: Date;
      openingHours: unknown;
      hasConflict: boolean;
      conflictMessage: string | null;
      isPinned: boolean;
      externalUrl: string | null;
      imageUrl: string | null;
      rating: number | null;
      sortOrder: number;
      notes: string | null;
    }>;
  }>;
  costBreakdown: {
    id: string;
    tripId: string;
    transport: number;
    accommodation: number;
    localTravel: number;
    sightseeing: number;
    food: number;
    contingency: number;
    total: number;
    currency: string;
    calculatedAt: Date;
  } | null;
}): Trip {
  return {
    id: row.id,
    userId: row.userId ?? undefined,
    shareToken: row.shareToken,
    title: row.title,
    origin: row.origin,
    originLat: row.originLat ?? undefined,
    originLng: row.originLng ?? undefined,
    destination: row.destination,
    destLat: row.destLat ?? undefined,
    destLng: row.destLng ?? undefined,
    startDate: row.startDate.toISOString(),
    endDate: row.endDate.toISOString(),
    budget: row.budget,
    currency: row.currency,
    numTravelers: row.numTravelers,
    preferences: (row.preferences as TravelPreferences) || ({} as TravelPreferences),
    status: (row.status as Trip["status"]) || "saved",
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    days: row.days
      .sort((a, b) => a.dayNumber - b.dayNumber)
      .map(
        (d): Day => ({
          id: d.id,
          tripId: d.tripId,
          dayNumber: d.dayNumber,
          date: d.date.toISOString(),
          notes: d.notes ?? undefined,
          activities: d.activities
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map(
              (a): Activity => ({
                id: a.id,
                dayId: a.dayId,
                name: a.name,
                type: (a.type as ActivityType) || "attraction",
                description: a.description ?? undefined,
                address: a.address ?? undefined,
                lat: a.lat ?? undefined,
                lng: a.lng ?? undefined,
                startTime: a.startTime ?? undefined,
                endTime: a.endTime ?? undefined,
                durationMins: a.durationMins ?? undefined,
                cost: a.cost ?? undefined,
                actualCost: a.actualCost ?? undefined,
                costCurrency: a.costCurrency,
                costStatus: (a.costStatus as DataStatus) || "estimated",
                costSource: a.costSource ?? undefined,
                lastUpdated: a.lastUpdated.toISOString(),
                openingHours: (a.openingHours as Record<string, string>) ?? undefined,
                hasConflict: a.hasConflict,
                conflictMessage: a.conflictMessage ?? undefined,
                isPinned: a.isPinned,
                externalUrl: a.externalUrl ?? undefined,
                imageUrl: a.imageUrl ?? undefined,
                rating: a.rating ?? undefined,
                sortOrder: a.sortOrder,
                notes: a.notes ?? undefined,
              }),
            ),
        }),
      ),
    costBreakdown: row.costBreakdown
      ? ({
          id: row.costBreakdown.id,
          tripId: row.costBreakdown.tripId,
          transport: row.costBreakdown.transport,
          accommodation: row.costBreakdown.accommodation,
          localTravel: row.costBreakdown.localTravel,
          sightseeing: row.costBreakdown.sightseeing,
          food: row.costBreakdown.food,
          contingency: row.costBreakdown.contingency,
          total: row.costBreakdown.total,
          currency: row.costBreakdown.currency,
          calculatedAt: row.costBreakdown.calculatedAt.toISOString(),
        } satisfies CostBreakdown)
      : undefined,
  };
}

export async function listTrips(userId?: string): Promise<Trip[]> {
  if (hasDatabase()) {
    const rows = await prisma.trip.findMany({
      where: userId ? { userId } : undefined,
      orderBy: { updatedAt: "desc" },
      include: {
        days: { include: { activities: true } },
        costBreakdown: true,
      },
    });
    return rows.map(mapPrismaTrip);
  }
  return Array.from(memTrips.values())
    .filter((t) => !userId || t.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getTripById(id: string): Promise<Trip | null> {
  if (hasDatabase()) {
    const row = await prisma.trip.findUnique({
      where: { id },
      include: {
        days: { include: { activities: true } },
        costBreakdown: true,
      },
    });
    return row ? mapPrismaTrip(row) : null;
  }
  return memTrips.get(id) ?? null;
}

export async function getTripByShareToken(shareToken: string): Promise<Trip | null> {
  if (hasDatabase()) {
    const row = await prisma.trip.findUnique({
      where: { shareToken },
      include: {
        days: { include: { activities: true } },
        costBreakdown: true,
      },
    });
    return row ? mapPrismaTrip(row) : null;
  }
  return Array.from(memTrips.values()).find((t) => t.shareToken === shareToken) ?? null;
}

export class VersionConflictError extends Error {
  currentVersion: number;
  constructor(currentVersion: number) {
    super("Trip was modified by another collaborator. Please refresh before saving.");
    this.name = "VersionConflictError";
    this.currentVersion = currentVersion;
  }
}

export async function saveTrip(
  input: Partial<Trip> & { userId?: string; expectedVersion?: number },
): Promise<Trip> {
  const id = input.id && !input.id.startsWith("trip-") ? input.id : uuidv4();
  const shareToken = input.shareToken || uuidv4();
  const now = new Date();

  if (hasDatabase()) {
    const existing = await prisma.trip.findUnique({ where: { id } });
    if (existing) {
      if (
        input.expectedVersion !== undefined &&
        existing.version !== input.expectedVersion
      ) {
        throw new VersionConflictError(existing.version);
      }
      await prisma.day.deleteMany({ where: { tripId: id } });
      await prisma.costBreakdown.deleteMany({ where: { tripId: id } });
    }

    const saved = await prisma.trip.upsert({
      where: { id },
      create: {
        id,
        userId: input.userId || null,
        shareToken,
        title: input.title || `${input.destination || "My"} Trip`,
        origin: input.origin || "",
        originLat: input.originLat ?? null,
        originLng: input.originLng ?? null,
        destination: input.destination || "",
        destLat: input.destLat ?? null,
        destLng: input.destLng ?? null,
        startDate: input.startDate ? new Date(input.startDate) : now,
        endDate: input.endDate ? new Date(input.endDate) : now,
        budget: Number(input.budget || 0),
        currency: input.currency || "USD",
        numTravelers: Number(input.numTravelers || 1),
        preferences: (input.preferences || {}) as object,
        status: "saved",
        version: 1,
        days: {
          create: (input.days || []).map((day, dIdx) => ({
            dayNumber: day.dayNumber || dIdx + 1,
            date: day.date ? new Date(day.date) : now,
            notes: day.notes ?? null,
            activities: {
              create: (day.activities || []).map((act, aIdx) => ({
                name: act.name,
                type: act.type || "attraction",
                description: act.description ?? null,
                address: act.address ?? null,
                lat: act.lat ?? null,
                lng: act.lng ?? null,
                startTime: act.startTime ?? null,
                endTime: act.endTime ?? null,
                durationMins: act.durationMins ?? null,
                cost: act.cost ?? null,
                actualCost: act.actualCost ?? null,
                costCurrency: act.costCurrency || input.currency || "USD",
                costStatus: act.costStatus || "estimated",
                costSource: act.costSource ?? null,
                lastUpdated: act.lastUpdated ? new Date(act.lastUpdated) : now,
                openingHours: (act.openingHours || {}) as object,
                hasConflict: Boolean(act.hasConflict),
                conflictMessage: act.conflictMessage ?? null,
                isPinned: Boolean(act.isPinned),
                externalUrl: act.externalUrl ?? null,
                imageUrl: act.imageUrl ?? null,
                rating: act.rating ?? null,
                sortOrder: act.sortOrder ?? aIdx,
                notes: act.notes ?? null,
              })),
            },
          })),
        },
        costBreakdown: input.costBreakdown
          ? {
              create: {
                transport: input.costBreakdown.transport || 0,
                accommodation: input.costBreakdown.accommodation || 0,
                localTravel: input.costBreakdown.localTravel || 0,
                sightseeing: input.costBreakdown.sightseeing || 0,
                food: input.costBreakdown.food || 0,
                contingency: input.costBreakdown.contingency || 0,
                total: input.costBreakdown.total || 0,
                currency: input.costBreakdown.currency || input.currency || "USD",
              },
            }
          : undefined,
      },
      update: {
        title: input.title || `${input.destination || "My"} Trip`,
        budget: Number(input.budget || 0),
        currency: input.currency || "USD",
        numTravelers: Number(input.numTravelers || 1),
        preferences: (input.preferences || {}) as object,
        status: "saved",
        version: { increment: 1 },
        days: {
          create: (input.days || []).map((day, dIdx) => ({
            dayNumber: day.dayNumber || dIdx + 1,
            date: day.date ? new Date(day.date) : now,
            notes: day.notes ?? null,
            activities: {
              create: (day.activities || []).map((act, aIdx) => ({
                name: act.name,
                type: act.type || "attraction",
                description: act.description ?? null,
                address: act.address ?? null,
                lat: act.lat ?? null,
                lng: act.lng ?? null,
                startTime: act.startTime ?? null,
                endTime: act.endTime ?? null,
                durationMins: act.durationMins ?? null,
                cost: act.cost ?? null,
                actualCost: act.actualCost ?? null,
                costCurrency: act.costCurrency || input.currency || "USD",
                costStatus: act.costStatus || "estimated",
                costSource: act.costSource ?? null,
                lastUpdated: act.lastUpdated ? new Date(act.lastUpdated) : now,
                openingHours: (act.openingHours || {}) as object,
                hasConflict: Boolean(act.hasConflict),
                conflictMessage: act.conflictMessage ?? null,
                isPinned: Boolean(act.isPinned),
                externalUrl: act.externalUrl ?? null,
                imageUrl: act.imageUrl ?? null,
                rating: act.rating ?? null,
                sortOrder: act.sortOrder ?? aIdx,
                notes: act.notes ?? null,
              })),
            },
          })),
        },
        costBreakdown: input.costBreakdown
          ? {
              create: {
                transport: input.costBreakdown.transport || 0,
                accommodation: input.costBreakdown.accommodation || 0,
                localTravel: input.costBreakdown.localTravel || 0,
                sightseeing: input.costBreakdown.sightseeing || 0,
                food: input.costBreakdown.food || 0,
                contingency: input.costBreakdown.contingency || 0,
                total: input.costBreakdown.total || 0,
                currency: input.costBreakdown.currency || input.currency || "USD",
              },
            }
          : undefined,
      },
      include: {
        days: { include: { activities: true } },
        costBreakdown: true,
      },
    });
    return mapPrismaTrip(saved);
  }

  const existingMem = memTrips.get(id);
  if (
    existingMem &&
    input.expectedVersion !== undefined &&
    (existingMem.version || 1) !== input.expectedVersion
  ) {
    throw new VersionConflictError(existingMem.version || 1);
  }

  const trip: Trip = {
    id,
    userId: input.userId ?? existingMem?.userId,
    shareToken,
    title: input.title || `${input.destination || "My"} Trip`,
    origin: input.origin || "",
    originLat: input.originLat,
    originLng: input.originLng,
    destination: input.destination || "",
    destLat: input.destLat,
    destLng: input.destLng,
    startDate: input.startDate || now.toISOString(),
    endDate: input.endDate || now.toISOString(),
    budget: Number(input.budget || 0),
    currency: input.currency || "USD",
    numTravelers: Number(input.numTravelers || 1),
    preferences: (input.preferences || {}) as TravelPreferences,
    status: "saved",
    version: existingMem ? (existingMem.version || 1) + 1 : 1,
    createdAt: input.createdAt || existingMem?.createdAt || now.toISOString(),
    updatedAt: now.toISOString(),
    days: input.days || [],
    costBreakdown: input.costBreakdown,
  };
  memTrips.set(id, trip);
  return trip;
}

export async function deleteTrip(id: string): Promise<void> {
  if (hasDatabase()) {
    await prisma.trip.deleteMany({ where: { id } });
    return;
  }
  memTrips.delete(id);
}
