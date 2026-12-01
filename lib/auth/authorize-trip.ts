import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { validate as isUuid } from "uuid";
import { getSessionUser } from "./session";
import { hashOpaqueToken, verifyOpaqueToken } from "./crypto";
import { getTripSecurityRecord } from "@/lib/db/store";
import { listCollaborators } from "@/lib/db/collab-store";
import type { CollaboratorRole, Trip } from "@/types";
import {
  ROLE_PERMISSIONS,
  resolveCollaboratorPermissions,
  type TripPermission,
} from "./role-permissions";

export { resolveCollaboratorPermissions, type TripPermission };

export type TripIdentityType =
  | "registered_owner"
  | "collaborator"
  | "guest_owner";

export interface AuthorizedTripContext {
  trip: Trip;
  role: CollaboratorRole;
  identityType: TripIdentityType;
  actorIdentity: string;
  userId?: string;
  permissions: Set<TripPermission>;
}

export const GUEST_COOKIE_PREFIX = "roamly_guest_";

export function guestCookieName(tripId: string): string {
  return `${GUEST_COOKIE_PREFIX}${tripId}`;
}

export function generateGuestCredential(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  return { rawToken, tokenHash: hashOpaqueToken(rawToken) };
}

export function setGuestTripCookie(
  response: NextResponse,
  tripId: string,
  rawToken: string,
): void {
  response.cookies.set(guestCookieName(tripId), rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearGuestTripCookie(response: NextResponse, tripId: string): void {
  response.cookies.set(guestCookieName(tripId), "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function authorizeTrip(
  tripId: string,
  requiredPermission: TripPermission,
): Promise<
  | { ok: true; ctx: AuthorizedTripContext }
  | { ok: false; response: NextResponse }
> {
  if (!tripId || !isUuid(tripId)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Trip not found" }, { status: 404 }),
    };
  }

  const record = await getTripSecurityRecord(tripId);
  if (!record) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Trip not found" }, { status: 404 }),
    };
  }

  const { trip, guestTokenHash } = record;
  const sessionUser = await getSessionUser();

  // 1. Registered trip (owned by a user)
  if (trip.userId) {
    if (!sessionUser) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
      };
    }

    if (sessionUser.userId === trip.userId) {
      const perms = new Set<TripPermission>(ROLE_PERMISSIONS.owner);
      if (!perms.has(requiredPermission)) {
        return {
          ok: false,
          response: NextResponse.json({ error: "Not authorised" }, { status: 403 }),
        };
      }
      return {
        ok: true,
        ctx: {
          trip,
          role: "owner",
          identityType: "registered_owner",
          actorIdentity: sessionUser.email,
          userId: sessionUser.userId,
          permissions: perms,
        },
      };
    }

    const collabs = await listCollaborators(tripId);
    const matchedCollab = collabs.find(
      (c) => c.email.toLowerCase() === sessionUser.email.toLowerCase(),
    );
    if (!matchedCollab) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Not authorised" }, { status: 403 }),
      };
    }

    const resolved = resolveCollaboratorPermissions(matchedCollab.role);
    if (!resolved || !resolved.permissions.has(requiredPermission)) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Not authorised" }, { status: 403 }),
      };
    }
    return {
      ok: true,
      ctx: {
        trip,
        role: resolved.role,
        identityType: "collaborator",
        actorIdentity: sessionUser.email,
        userId: sessionUser.userId,
        permissions: resolved.permissions,
      },
    };
  }

  // 2. Guest trip (must have a valid guestTokenHash and matching HttpOnly cookie)
  // Legacy ownerless trips (userId == null && guestTokenHash == null) are treated as not found (404).
  if (!guestTokenHash) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Trip not found" }, { status: 404 }),
    };
  }

  const cookieStore = await cookies();
  const guestCookie = cookieStore.get(guestCookieName(tripId))?.value;
  if (!guestCookie) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }

  if (!verifyOpaqueToken(guestCookie, guestTokenHash)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not authorised" }, { status: 403 }),
    };
  }

  const perms = new Set<TripPermission>(ROLE_PERMISSIONS.owner);
  if (!perms.has(requiredPermission)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not authorised" }, { status: 403 }),
    };
  }

  return {
    ok: true,
    ctx: {
      trip,
      role: "owner",
      identityType: "guest_owner",
      actorIdentity: `guest:${tripId.slice(0, 8)}`,
      permissions: perms,
    },
  };
}
