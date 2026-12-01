import { v4 as uuidv4, validate as isUuid } from "uuid";
import { Prisma } from "@prisma/client";
import { hasDatabase, prisma } from "./prisma.ts";
import type {
  Activity,
  CostBreakdown,
  Day,
  DataStatus,
  ActivityType,
  TravelPreferences,
  Trip,
} from "@/types";

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
}

export interface TripSecurityRecord {
  trip: Trip;
  guestTokenHash: string | null;
  shareRevokedAt: string | null;
  shareExpiresAt: string | null;
}

export class TripClaimConflictError extends Error {
  constructor() {
    super("Trip has already been claimed");
    this.name = "TripClaimConflictError";
  }
}

export class DuplicateUserError extends Error {
  constructor() {
    super("An account with this email already exists");
    this.name = "DuplicateUserError";
  }
}

export class VersionConflictError extends Error {
  currentVersion: number;
  constructor(currentVersion: number) {
    super("Trip was modified by another collaborator. Please refresh before saving.");
    this.name = "VersionConflictError";
    this.currentVersion = currentVersion;
  }
}

interface MemTripEntry {
  trip: Trip;
  guestTokenHash: string | null;
  shareRevokedAt: string | null;
  shareExpiresAt: string | null;
}

const globalStore = globalThis as unknown as {
  roamlyUsers?: Map<string, StoredUser>;
  roamlyTrips?: Map<string, MemTripEntry>;
};

const memUsers = (globalStore.roamlyUsers ??= new Map<string, StoredUser>());
const memTrips = (globalStore.roamlyTrips ??= new Map<string, MemTripEntry>());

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

export async function findUserById(userId: string): Promise<StoredUser | null> {
  if (hasDatabase()) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.passwordHash) return null;
    return {
      id: user.id,
      email: user.email,
      name: user.name || user.email.split("@")[0],
      passwordHash: user.passwordHash,
    };
  }
  return memUsers.get(userId) ?? null;
}

export async function createUser(input: {
  email: string;
  name: string;
  passwordHash: string;
}): Promise<StoredUser> {
  const normalized = input.email.trim().toLowerCase();
  if (hasDatabase()) {
    try {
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
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new DuplicateUserError();
      }
      throw err;
    }
  }

  const dup = Array.from(memUsers.values()).some((u) => u.email.toLowerCase() === normalized);
  if (dup) throw new DuplicateUserError();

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

function num(val: unknown, fallback = 0): number {
  if (val == null) return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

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
  budget: unknown;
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
      cost: unknown;
      actualCost: unknown;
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
    transport: unknown;
    accommodation: unknown;
    localTravel: unknown;
    sightseeing: unknown;
    food: unknown;
    contingency: unknown;
    total: unknown;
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
    budget: num(row.budget),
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
                cost: a.cost != null ? num(a.cost) : undefined,
                actualCost: a.actualCost != null ? num(a.actualCost) : undefined,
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
          transport: num(row.costBreakdown.transport),
          accommodation: num(row.costBreakdown.accommodation),
          localTravel: num(row.costBreakdown.localTravel),
          sightseeing: num(row.costBreakdown.sightseeing),
          food: num(row.costBreakdown.food),
          contingency: num(row.costBreakdown.contingency),
          total: num(row.costBreakdown.total),
          currency: row.costBreakdown.currency,
          calculatedAt: row.costBreakdown.calculatedAt.toISOString(),
        } satisfies CostBreakdown)
      : undefined,
  };
}

export async function listTrips(userId: string, userEmail?: string): Promise<Trip[]> {
  const normalizedEmail = userEmail?.trim().toLowerCase();
  if (hasDatabase()) {
    const rows = await prisma.trip.findMany({
      where: normalizedEmail
        ? {
            OR: [
              { userId },
              { collaborators: { some: { email: normalizedEmail } } },
            ],
          }
        : { userId },
      orderBy: { updatedAt: "desc" },
      include: {
        days: { include: { activities: true } },
        costBreakdown: true,
      },
    });
    return rows.map(mapPrismaTrip);
  }
  return Array.from(memTrips.values())
    .map((e) => e.trip)
    .filter((t) => t.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getTripSecurityRecord(id: string): Promise<TripSecurityRecord | null> {
  if (hasDatabase()) {
    const row = await prisma.trip.findUnique({
      where: { id },
      include: {
        days: { include: { activities: true } },
        costBreakdown: true,
      },
    });
    if (!row) return null;
    return {
      trip: mapPrismaTrip(row),
      guestTokenHash: row.guestTokenHash,
      shareRevokedAt: row.shareRevokedAt ? row.shareRevokedAt.toISOString() : null,
      shareExpiresAt: row.shareExpiresAt ? row.shareExpiresAt.toISOString() : null,
    };
  }
  const entry = memTrips.get(id);
  return entry
    ? {
        trip: entry.trip,
        guestTokenHash: entry.guestTokenHash,
        shareRevokedAt: entry.shareRevokedAt,
        shareExpiresAt: entry.shareExpiresAt,
      }
    : null;
}

export async function getTripById(id: string): Promise<Trip | null> {
  const rec = await getTripSecurityRecord(id);
  return rec ? rec.trip : null;
}

export async function getTripByShareToken(shareToken: string): Promise<Trip | null> {
  if (!isUuid(shareToken)) return null;
  const now = Date.now();

  if (hasDatabase()) {
    const row = await prisma.trip.findUnique({
      where: { shareToken },
      include: {
        days: { include: { activities: true } },
        costBreakdown: true,
      },
    });
    if (!row) return null;
    if (row.shareRevokedAt) return null;
    if (row.shareExpiresAt && row.shareExpiresAt.getTime() < now) return null;
    return mapPrismaTrip(row);
  }

  const entry = Array.from(memTrips.values()).find((e) => e.trip.shareToken === shareToken);
  if (!entry) return null;
  if (entry.shareRevokedAt) return null;
  if (entry.shareExpiresAt && new Date(entry.shareExpiresAt).getTime() < now) return null;
  return entry.trip;
}

export async function saveTrip(
  input: Partial<Trip> & {
    userId?: string;
    guestTokenHash?: string | null;
    expectedVersion?: number;
    shareRevokedAt?: string | null;
    shareExpiresAt?: string | null;
  },
): Promise<Trip> {
  const id = input.id && isUuid(input.id) ? input.id : uuidv4();
  const shareToken =
    input.shareToken && isUuid(input.shareToken) ? input.shareToken : uuidv4();
  const now = new Date();

  const mapActivityCreate = (act: Activity, aIdx: number) => ({
    ...(act.id && isUuid(act.id) ? { id: act.id } : {}),
    name: act.name,
    type: (act.type || "attraction") as ActivityType,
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
    costStatus: (act.costStatus || "estimated") as DataStatus,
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
  });

  if (hasDatabase()) {
    const saved = await prisma.$transaction(
      async (tx) => {
        if (input.id) {
          const existing = await tx.trip.findUnique({ where: { id } });
          if (existing) {
            if (
              input.expectedVersion !== undefined &&
              existing.version !== input.expectedVersion
            ) {
              throw new VersionConflictError(existing.version);
            }
            await tx.day.deleteMany({ where: { tripId: id } });
            await tx.costBreakdown.deleteMany({ where: { tripId: id } });
          }
        }

      return tx.trip.upsert({
        where: { id },
        create: {
          id,
          userId: input.userId || null,
          guestTokenHash: input.guestTokenHash ?? null,
          shareToken,
          shareRevokedAt: input.shareRevokedAt ? new Date(input.shareRevokedAt) : null,
          shareExpiresAt: input.shareExpiresAt ? new Date(input.shareExpiresAt) : null,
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
                create: (day.activities || []).map(mapActivityCreate),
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
          ...(input.shareToken ? { shareToken } : {}),
          ...(input.shareRevokedAt !== undefined
            ? { shareRevokedAt: input.shareRevokedAt ? new Date(input.shareRevokedAt) : null }
            : {}),
          ...(input.shareExpiresAt !== undefined
            ? { shareExpiresAt: input.shareExpiresAt ? new Date(input.shareExpiresAt) : null }
            : {}),
          days: {
            create: (input.days || []).map((day, dIdx) => ({
              dayNumber: day.dayNumber || dIdx + 1,
              date: day.date ? new Date(day.date) : now,
              notes: day.notes ?? null,
              activities: {
                create: (day.activities || []).map(mapActivityCreate),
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
    },
    { maxWait: 10_000, timeout: 20_000 },
  );

    return mapPrismaTrip(saved);
  }

  const existingEntry = memTrips.get(id);
  if (
    existingEntry &&
    input.expectedVersion !== undefined &&
    (existingEntry.trip.version || 1) !== input.expectedVersion
  ) {
    throw new VersionConflictError(existingEntry.trip.version || 1);
  }

  const trip: Trip = {
    id,
    userId: input.userId ?? existingEntry?.trip.userId,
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
    version: existingEntry ? (existingEntry.trip.version || 1) + 1 : 1,
    createdAt: input.createdAt || existingEntry?.trip.createdAt || now.toISOString(),
    updatedAt: now.toISOString(),
    days: (input.days || []).map((d) => ({
      ...d,
      activities: (d.activities || []).map((a) => ({
        ...a,
        id: a.id && isUuid(a.id) ? a.id : uuidv4(),
      })),
    })),
    costBreakdown: input.costBreakdown,
  };

  memTrips.set(id, {
    trip,
    guestTokenHash:
      input.guestTokenHash !== undefined
        ? input.guestTokenHash
        : existingEntry?.guestTokenHash ?? null,
    shareRevokedAt:
      input.shareRevokedAt !== undefined
        ? input.shareRevokedAt
        : existingEntry?.shareRevokedAt ?? null,
    shareExpiresAt:
      input.shareExpiresAt !== undefined
        ? input.shareExpiresAt
        : existingEntry?.shareExpiresAt ?? null,
  });

  return trip;
}

export async function claimGuestTrip(
  tripId: string,
  userId: string,
  expectedGuestTokenHash?: string,
): Promise<Trip | null> {
  if (hasDatabase()) {
    const res = await prisma.trip.updateMany({
      where: {
        id: tripId,
        userId: null,
        guestTokenHash: expectedGuestTokenHash ?? { not: null },
      },
      data: { userId, guestTokenHash: null },
    });
    if (res.count === 0) {
      throw new TripClaimConflictError();
    }
    return getTripById(tripId);
  }
  const entry = memTrips.get(tripId);
  if (!entry) return null;
  if (
    entry.trip.userId !== undefined ||
    !entry.guestTokenHash ||
    (expectedGuestTokenHash && entry.guestTokenHash !== expectedGuestTokenHash)
  ) {
    throw new TripClaimConflictError();
  }
  entry.trip = { ...entry.trip, userId };
  entry.guestTokenHash = null;
  return entry.trip;
}

export async function rotateTripShareToken(
  tripId: string,
  expiresAt?: string | null,
): Promise<{ shareToken: string; trip: Trip } | null> {
  const newToken = uuidv4();
  if (hasDatabase()) {
    const updated = await prisma.trip.update({
      where: { id: tripId },
      data: {
        shareToken: newToken,
        shareRevokedAt: null,
        shareExpiresAt: expiresAt ? new Date(expiresAt) : null,
      },
      include: { days: { include: { activities: true } }, costBreakdown: true },
    });
    return { shareToken: newToken, trip: mapPrismaTrip(updated) };
  }
  const entry = memTrips.get(tripId);
  if (!entry) return null;
  entry.trip = { ...entry.trip, shareToken: newToken };
  entry.shareRevokedAt = null;
  entry.shareExpiresAt = expiresAt ?? null;
  return { shareToken: newToken, trip: entry.trip };
}

export async function revokeTripShareToken(tripId: string): Promise<boolean> {
  const revokedAt = new Date();
  if (hasDatabase()) {
    await prisma.trip.update({
      where: { id: tripId },
      data: { shareRevokedAt: revokedAt },
    });
    return true;
  }
  const entry = memTrips.get(tripId);
  if (!entry) return false;
  entry.shareRevokedAt = revokedAt.toISOString();
  return true;
}

export async function deleteTrip(id: string): Promise<void> {
  if (hasDatabase()) {
    await prisma.trip.deleteMany({ where: { id } });
    return;
  }
  memTrips.delete(id);
}
