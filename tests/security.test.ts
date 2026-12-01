import test from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  hashOpaqueToken,
  verifyOpaqueToken,
  SessionConfigError,
} from "../lib/auth/crypto.ts";
import { checkRateLimit } from "../lib/auth/rate-limit.ts";
import { resolveCollaboratorPermissions } from "../lib/auth/role-permissions.ts";
import {
  CreateTripSchema,
  hasForbiddenSecurityFields,
  PatchTripSchema,
} from "../lib/validation/trip-schema.ts";
import {
  saveTrip,
  getTripSecurityRecord,
  getTripByShareToken,
  rotateTripShareToken,
  revokeTripShareToken,
  claimGuestTrip,
  TripClaimConflictError,
  VersionConflictError,
  createUser,
  DuplicateUserError,
} from "../lib/db/store.ts";
import {
  castVote,
  InvalidActivityForTripError,
  addCollaborator,
  listCollaborators,
  addExpense,
  deleteExpense,
} from "../lib/db/collab-store.ts";

const TEST_SECRET = "0123456789abcdef0123456789abcdef_test_secret";

test("A1/A2: missing or weak SESSION_SECRET fails securely and tokens reject tampering/expiry", () => {
  const prev = process.env.SESSION_SECRET;
  delete process.env.SESSION_SECRET;

  assert.throws(
    () => signSessionToken({ userId: "u1", email: "a@b.com", name: "A" }),
    SessionConfigError,
  );

  process.env.SESSION_SECRET = "too-short";
  assert.throws(
    () => signSessionToken({ userId: "u1", email: "a@b.com", name: "A" }),
    SessionConfigError,
  );

  process.env.SESSION_SECRET = TEST_SECRET;
  const token = signSessionToken({ userId: "u1", email: "a@b.com", name: "Alice" });
  assert.deepEqual(verifySessionToken(token), {
    userId: "u1",
    email: "a@b.com",
    name: "Alice",
  });

  // Tampered payload
  const [data, sig] = token.split(".");
  const tamperedPayload = Buffer.from(
    JSON.stringify({ userId: "u2", email: "a@b.com", name: "Alice", exp: Date.now() + 10000 }),
  ).toString("base64url");
  assert.equal(verifySessionToken(`${tamperedPayload}.${sig}`), null);

  // Bad signature
  assert.equal(verifySessionToken(`${data}.bad_sig`), null);

  // Missing exp rejected
  assert.equal(verifySessionToken("not-a-jwt"), null);

  if (prev !== undefined) process.env.SESSION_SECRET = prev;
  else delete process.env.SESSION_SECRET;
});

test("A3: scrypt password hashing rejects >128 char passwords and malformed hashes", () => {
  const hash = hashPassword("CorrectHorse123!");
  assert.equal(verifyPassword("CorrectHorse123!", hash), true);
  assert.equal(verifyPassword("WrongPass123!", hash), false);
  assert.equal(verifyPassword("x".repeat(129), hash), false);
  assert.equal(verifyPassword("CorrectHorse123!", "malformed"), false);
  assert.equal(verifyPassword("CorrectHorse123!", "abcd:1234"), false);
  assert.throws(() => hashPassword("x".repeat(129)));
});

test("A5: rate limiter fails closed in production when Upstash Redis is not configured", async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;

  (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;

  const res = await checkRateLimit("login:test:ip", 5, 60_000);
  assert.equal(res.allowed, false);
  assert.equal(res.unavailable, true);

  (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
  if (prevUrl) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
  if (prevTok) process.env.UPSTASH_REDIS_REST_TOKEN = prevTok;
});

test("B4/B5/D1/D4: guest credential hashing, share rotation/revocation, vote trip integrity & version conflict", async () => {
  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "";
  try {
  const rawToken = "guest-secret-token-value-123456";
  const tokenHash = hashOpaqueToken(rawToken);
  assert.equal(verifyOpaqueToken(rawToken, tokenHash), true);
  assert.equal(verifyOpaqueToken("wrong-token", tokenHash), false);

  // Duplicate user rejection
  const email = `sec-${Date.now()}@example.com`;
  await createUser({ email, name: "Sec", passwordHash: hashPassword("Password123!") });
  await assert.rejects(
    () => createUser({ email, name: "Sec", passwordHash: hashPassword("Password123!") }),
    DuplicateUserError,
  );

  // Create guest trip with hashed credential
  const guestTrip = await saveTrip({
    origin: "London",
    destination: "Paris",
    budget: 1000,
    currency: "USD",
    numTravelers: 1,
    guestTokenHash: tokenHash,
    days: [
      {
        id: "d1",
        tripId: "",
        dayNumber: 1,
        date: "2026-12-10T00:00:00.000Z",
        activities: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            dayId: "d1",
            name: "Louvre",
            type: "attraction",
            costCurrency: "USD",
            costStatus: "estimated",
            lastUpdated: "2026-12-01T00:00:00.000Z",
            hasConflict: false,
            isPinned: false,
            sortOrder: 0,
          },
        ],
      },
    ],
  });

  const secRec = await getTripSecurityRecord(guestTrip.id);
  assert.equal(secRec?.guestTokenHash, tokenHash);

  // Version conflict check
  await assert.rejects(
    () => saveTrip({ ...guestTrip, id: guestTrip.id, expectedVersion: 999 }),
    VersionConflictError,
  );

  // Vote on activity from another trip rejected
  await assert.rejects(
    () =>
      castVote(
        guestTrip.id,
        "22222222-2222-4222-8222-222222222222",
        "voter@example.com",
        1,
      ),
    InvalidActivityForTripError,
  );

  // Valid vote succeeds
  const actId = guestTrip.days[0].activities[0].id;
  const votes = await castVote(guestTrip.id, actId, "voter@example.com", 1);
  assert.equal(votes[actId].upvotes, 1);

  // Share token rotation & revocation
  const oldShare = guestTrip.shareToken;
  assert.ok(await getTripByShareToken(oldShare));
  const rotated = await rotateTripShareToken(guestTrip.id);
  assert.ok(rotated);
  assert.equal(await getTripByShareToken(oldShare), null);
  assert.ok(await getTripByShareToken(rotated.shareToken));

  await revokeTripShareToken(guestTrip.id);
  assert.equal(await getTripByShareToken(rotated.shareToken), null);

  // Collaborator deduplication
  await addCollaborator(guestTrip.id, "Collab@Example.com", "Collab");
  await addCollaborator(guestTrip.id, "collab@example.com", "Collab");
  const collabs = await listCollaborators(guestTrip.id);
  assert.equal(collabs.length, 1);

  // Expense add & delete
  const exp = await addExpense(guestTrip.id, {
    title: "Train",
    amount: 50,
    currency: "USD",
    paidBy: "collab@example.com",
    splitAmong: ["collab@example.com"],
  });
  assert.equal(await deleteExpense(guestTrip.id, exp.id), true);
  assert.equal(await deleteExpense(guestTrip.id, exp.id), false);

  // Claim guest trip (first succeeds, second concurrent claim fails with TripClaimConflictError)
  const claimed = await claimGuestTrip(guestTrip.id, "user-owner-1", tokenHash);
  assert.equal(claimed?.userId, "user-owner-1");
  const afterClaim = await getTripSecurityRecord(guestTrip.id);
  assert.equal(afterClaim?.guestTokenHash, null);
  await assert.rejects(
    () => claimGuestTrip(guestTrip.id, "user-owner-2", tokenHash),
    TripClaimConflictError,
  );
  } finally {
    if (prevDbUrl !== undefined) {
      process.env.DATABASE_URL = prevDbUrl;
    } else {
      delete process.env.DATABASE_URL;
    }
  }
});

test("Collaborator role authorization: viewer is read-only, collaborator cannot manage trip, invalid roles rejected", () => {
  const viewer = resolveCollaboratorPermissions("viewer");
  assert.ok(viewer);
  assert.equal(viewer.role, "viewer");
  assert.equal(viewer.permissions.has("view"), true);
  assert.equal(viewer.permissions.has("edit_itinerary"), false);
  assert.equal(viewer.permissions.has("manage_expenses"), false);
  assert.equal(viewer.permissions.has("vote"), false);
  assert.equal(viewer.permissions.has("manage_collaborators"), false);
  assert.equal(viewer.permissions.has("manage_sharing"), false);
  assert.equal(viewer.permissions.has("delete_trip"), false);

  const collab = resolveCollaboratorPermissions("collaborator");
  assert.ok(collab);
  assert.equal(collab.role, "collaborator");
  assert.equal(collab.permissions.has("view"), true);
  assert.equal(collab.permissions.has("edit_itinerary"), true);
  assert.equal(collab.permissions.has("manage_expenses"), true);
  assert.equal(collab.permissions.has("vote"), true);
  assert.equal(collab.permissions.has("manage_collaborators"), false);
  assert.equal(collab.permissions.has("manage_sharing"), false);
  assert.equal(collab.permissions.has("delete_trip"), false);

  const owner = resolveCollaboratorPermissions("owner");
  assert.ok(owner);
  assert.equal(owner.role, "owner");
  assert.equal(owner.permissions.has("manage_collaborators"), true);
  assert.equal(owner.permissions.has("manage_sharing"), true);
  assert.equal(owner.permissions.has("delete_trip"), true);

  for (const invalid of ["admin", "editor", "", null, undefined, "toString", "__proto__"]) {
    assert.equal(resolveCollaboratorPermissions(invalid), null);
  }
});

test("Share token expiration denies access after expiry", async () => {
  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "";
  try {
    const expiredTrip = await saveTrip({
      origin: "Rome",
      destination: "Milan",
      budget: 500,
      currency: "USD",
      numTravelers: 1,
      userId: "user-exp-1",
      shareExpiresAt: new Date(Date.now() - 60_000).toISOString(),
    });
    const fetched = await getTripByShareToken(expiredTrip.shareToken);
    assert.equal(fetched, null);
  } finally {
    if (prevDbUrl !== undefined) {
      process.env.DATABASE_URL = prevDbUrl;
    } else {
      delete process.env.DATABASE_URL;
    }
  }
});

test("Nested trip validation rejects invalid activity fields and forbidden security keys", () => {
  assert.equal(hasForbiddenSecurityFields({ guestTokenHash: "evil" }), true);
  assert.equal(
    hasForbiddenSecurityFields({
      days: [{ dayNumber: 1, date: "2026-12-10", activities: [{ name: "X", userId: "evil" }] }],
    }),
    true,
  );
  assert.equal(hasForbiddenSecurityFields({ origin: "A", destination: "B" }), false);

  const badCoord = CreateTripSchema.safeParse({
    origin: "London",
    destination: "Paris",
    startDate: "2026-12-10",
    endDate: "2026-12-11",
    budget: 500,
    days: [
      {
        dayNumber: 1,
        date: "2026-12-10",
        activities: [{ name: "Bad Lat", lat: 999, cost: -10 }],
      },
    ],
  });
  assert.equal(badCoord.success, false);

  const validPatch = PatchTripSchema.safeParse({
    title: "Updated",
    days: [
      {
        dayNumber: 1,
        date: "2026-12-10",
        activities: [{ name: "Louvre", type: "attraction", cost: 20, isPinned: true, sortOrder: 0 }],
      },
    ],
  });
  assert.equal(validPatch.success, true);
});
