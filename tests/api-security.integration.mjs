import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { PrismaClient } = require("@prisma/client");

const STAGING_REF = "dihfsyvafilvdxnuhdnl";
const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3099";

function assertStagingOnly() {
  const dbUrl = process.env.DATABASE_URL || "";
  const directUrl = process.env.DIRECT_URL || "";
  if (!dbUrl.includes(STAGING_REF)) {
    throw new Error(`ABORT: DATABASE_URL does not target staging ref ${STAGING_REF}`);
  }
  if (directUrl && !directUrl.includes(STAGING_REF)) {
    throw new Error(`ABORT: DIRECT_URL does not target staging ref ${STAGING_REF}`);
  }
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL || "";
  if (upstashUrl !== "http://127.0.0.1:3100") {
    throw new Error("ABORT: UPSTASH_REDIS_REST_URL must point to local mock http://127.0.0.1:3100");
  }
}

function startMockUpstash(port = 3100) {
  const counts = new Map();
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => { body += c; });
    req.on("end", () => {
      const cmds = JSON.parse(body || "[]");
      const out = cmds.map((c) => {
        const key = c[1];
        if (c[0] === "INCR") {
          const val = (counts.get(key) || 0) + 1;
          counts.set(key, val);
          return { result: val };
        }
        if (c[0] === "PTTL") return { result: 60000 };
        return { result: 1 };
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(out));
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

function extractCookies(headers) {
  const raw = typeof headers.getSetCookie === "function"
    ? headers.getSetCookie()
    : [];
  const jar = new Map();
  for (const line of raw) {
    const first = line.split(";")[0];
    const eq = first.indexOf("=");
    if (eq > 0) {
      const name = first.slice(0, eq).trim();
      const val = first.slice(eq + 1).trim();
      if (val) {
        jar.set(name, { value: val, raw: line });
      } else {
        jar.delete(name);
      }
    }
  }
  return jar;
}

function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v.value}`).join("; ");
}

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, json, cookies: extractCookies(res.headers) };
}

async function main() {
  assertStagingOnly();
  const prisma = new PrismaClient();
  const mockRedis = await startMockUpstash(3100);
  const createdEmails = [];
  let createdTripId = null;
  try {
  // 1. Unauthenticated /api/auth/me -> 200 { user: null }
  const meAnon = await req("/api/auth/me");
  assert.equal(meAnon.status, 200);
  assert.equal(meAnon.json.user, null);

  // 2. Signup user A -> 200 + HttpOnly cookie
  const emailA = `sec-a-${Date.now()}@example.com`;
  createdEmails.push(emailA);
  const signupA = await req("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email: emailA, name: "Alice", password: "Password123!" }),
  });
  assert.equal(signupA.status, 200, `signupA: ${JSON.stringify(signupA.json)}`);
  const sessA = signupA.cookies.get("roamly_session");
  assert.ok(sessA?.value, "roamly_session cookie should be set");
  assert.match(sessA.raw.toLowerCase(), /httponly/);
  assert.match(sessA.raw.toLowerCase(), /samesite=lax/);

  // 3. Duplicate signup -> 409
  const dup = await req("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email: emailA, name: "Alice", password: "Password123!" }),
  });
  assert.equal(dup.status, 409);

  // 4. Login wrong password -> 401, right password -> 200
  const badLogin = await req("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: emailA, password: "WrongPassword!" }),
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await req("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: emailA, password: "Password123!" }),
  });
  assert.equal(goodLogin.status, 200);
  const jarA = goodLogin.cookies;

  // 5. /api/trips unauthenticated -> 401; authenticated -> 200
  const tripsAnon = await req("/api/trips");
  assert.equal(tripsAnon.status, 401);
  const tripsAuth = await req("/api/trips", {
    headers: { Cookie: cookieHeader(jarA) },
  });
  assert.equal(tripsAuth.status, 200);

  // 6. Guest creates a trip -> 201 + roamly_guest_<id> HttpOnly cookie
  const actId = "11111111-1111-4111-8111-111111111111";
  const guestCreate = await req("/api/trips", {
    method: "POST",
    body: JSON.stringify({
      origin: "London",
      destination: "Paris",
      startDate: "2026-12-10",
      endDate: "2026-12-11",
      budget: 1200,
      currency: "USD",
      numTravelers: 1,
      days: [
        {
          dayNumber: 1,
          date: "2026-12-10T00:00:00.000Z",
          activities: [
            {
              id: actId,
              name: "Louvre Museum",
              type: "attraction",
              costCurrency: "USD",
              costStatus: "estimated",
              isPinned: false,
              sortOrder: 0,
            },
          ],
        },
      ],
    }),
  });
  assert.equal(guestCreate.status, 201, `guestCreate: ${JSON.stringify(guestCreate.json)}`);
  const guestTripId = guestCreate.json.trip.id;
  createdTripId = guestTripId;
  const guestCookieName = `roamly_guest_${guestTripId}`;
  const guestCookie = guestCreate.cookies.get(guestCookieName);
  assert.ok(guestCookie?.value, "guest trip cookie should be set");
  assert.match(guestCookie.raw.toLowerCase(), /httponly/);

  // 7. Anonymous or other user without guest cookie is denied (401); forged guest cookie -> 403
  const guestReadDenied = await req(`/api/trips/${guestTripId}`);
  assert.equal(guestReadDenied.status, 401);
  const guestReadOtherUser = await req(`/api/trips/${guestTripId}`, {
    headers: { Cookie: cookieHeader(jarA) },
  });
  assert.ok([401, 403].includes(guestReadOtherUser.status));
  const guestForgedCookie = await req(`/api/trips/${guestTripId}`, {
    headers: { Cookie: `${guestCookieName}=forged-invalid-token` },
  });
  assert.equal(guestForgedCookie.status, 403);
  const guestPatchDenied = await req(`/api/trips/${guestTripId}`, {
    method: "PATCH",
    headers: { Cookie: cookieHeader(jarA) },
    body: JSON.stringify({ title: "Hacked" }),
  });
  assert.ok([401, 403].includes(guestPatchDenied.status));

  // 8. Guest with cookie can read and patch
  const guestReadOk = await req(`/api/trips/${guestTripId}`, {
    headers: { Cookie: `${guestCookieName}=${guestCookie.value}` },
  });
  assert.equal(guestReadOk.status, 200);

  // 9. Claim guest trip: without guest cookie -> 403; with guest cookie -> 200
  const claimDenied = await req(`/api/trips/${guestTripId}/claim`, {
    method: "POST",
    headers: { Cookie: cookieHeader(jarA) },
  });
  assert.equal(claimDenied.status, 403);

  const claimOk = await req(`/api/trips/${guestTripId}/claim`, {
    method: "POST",
    headers: { Cookie: `${cookieHeader(jarA)}; ${guestCookieName}=${guestCookie.value}` },
  });
  assert.equal(claimOk.status, 200);

  // After claim, old guest cookie alone is denied, owner A is allowed
  const afterClaimGuest = await req(`/api/trips/${guestTripId}`, {
    headers: { Cookie: `${guestCookieName}=${guestCookie.value}` },
  });
  assert.ok([401, 403].includes(afterClaimGuest.status));
  const afterClaimOwner = await req(`/api/trips/${guestTripId}`, {
    headers: { Cookie: cookieHeader(jarA) },
  });
  assert.equal(afterClaimOwner.status, 200);

  // 10. Share link rotation and revocation
  const initialShareToken = afterClaimOwner.json.trip.shareToken;
  const shareRead1 = await req(`/api/share/${initialShareToken}`);
  assert.equal(shareRead1.status, 200);

  const rotateRes = await req(`/api/trips/${guestTripId}/share`, {
    method: "POST",
    headers: { Cookie: cookieHeader(jarA) },
    body: JSON.stringify({ action: "rotate" }),
  });
  assert.equal(rotateRes.status, 200);
  const newToken = rotateRes.json.shareToken;
  assert.notEqual(newToken, initialShareToken);

  const oldTokenRead = await req(`/api/share/${initialShareToken}`);
  assert.equal(oldTokenRead.status, 404);
  const newTokenRead = await req(`/api/share/${newToken}`);
  assert.equal(newTokenRead.status, 200);

  // 11. Collaborator B signup, invite, permissions, voting, expenses
  const emailB = `sec-b-${Date.now()}@example.com`;
  createdEmails.push(emailB);
  const signupB = await req("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email: emailB, name: "Bob", password: "Password123!" }),
  });
  assert.equal(signupB.status, 200);
  const jarB = signupB.cookies;

  // B cannot read A's trip before invite
  const bBefore = await req(`/api/trips/${guestTripId}`, {
    headers: { Cookie: cookieHeader(jarB) },
  });
  assert.equal(bBefore.status, 403);

  // A invites B
  const inviteB = await req(`/api/trips/${guestTripId}/collaborators`, {
    method: "POST",
    headers: { Cookie: cookieHeader(jarA) },
    body: JSON.stringify({ email: emailB, name: "Bob", role: "editor" }),
  });
  assert.equal(inviteB.status, 201);

  // B can read, vote on valid activity, but cannot delete trip or rotate share
  const bRead = await req(`/api/trips/${guestTripId}`, {
    headers: { Cookie: cookieHeader(jarB) },
  });
  assert.equal(bRead.status, 200);

  const bDeleteDenied = await req(`/api/trips/${guestTripId}`, {
    method: "DELETE",
    headers: { Cookie: cookieHeader(jarB) },
  });
  assert.equal(bDeleteDenied.status, 403);

  const bShareDenied = await req(`/api/trips/${guestTripId}/share`, {
    method: "POST",
    headers: { Cookie: cookieHeader(jarB) },
    body: JSON.stringify({ action: "revoke" }),
  });
  assert.equal(bShareDenied.status, 403);

  // Vote on nonexistent/foreign activity -> 400
  const badVote = await req(`/api/trips/${guestTripId}/votes`, {
    method: "POST",
    headers: { Cookie: cookieHeader(jarB) },
    body: JSON.stringify({
      activityId: "22222222-2222-4222-8222-222222222222",
      vote: 1,
    }),
  });
  assert.equal(badVote.status, 400);

  // Valid vote uses session email, not spoofed body
  const tripActId = bRead.json.trip.days[0].activities[0].id;
  const goodVote = await req(`/api/trips/${guestTripId}/votes`, {
    method: "POST",
    headers: { Cookie: cookieHeader(jarB) },
    body: JSON.stringify({ activityId: tripActId, vote: 1, voterEmail: "spoof@evil.com" }),
  });
  assert.equal(goodVote.status, 200);
  assert.ok(goodVote.json.votes && typeof goodVote.json.votes === "object");
  assert.ok(goodVote.json.votes[tripActId]);
  assert.ok(JSON.stringify(goodVote.json.votes).includes(emailB));
  assert.ok(!JSON.stringify(goodVote.json.votes).includes("spoof@evil.com"));

  // Expense rejects unknown participant, accepts real participant
  const badExp = await req(`/api/trips/${guestTripId}/expenses`, {
    method: "POST",
    headers: { Cookie: cookieHeader(jarB) },
    body: JSON.stringify({
      title: "Taxi",
      amount: 30,
      currency: "USD",
      paidBy: "stranger@evil.com",
      splitAmong: [emailB],
    }),
  });
  assert.equal(badExp.status, 400);

  const goodExp = await req(`/api/trips/${guestTripId}/expenses`, {
    method: "POST",
    headers: { Cookie: cookieHeader(jarB) },
    body: JSON.stringify({
      title: "Taxi",
      amount: 30,
      currency: "USD",
      paidBy: emailB,
      splitAmong: [emailA, emailB],
    }),
  });
  assert.ok([200, 201].includes(goodExp.status));
  const expId = goodExp.json.expense.id;

  // Delete expense
  const delExp = await req(`/api/trips/${guestTripId}/expenses?expenseId=${encodeURIComponent(expId)}`, {
    method: "DELETE",
    headers: { Cookie: cookieHeader(jarB) },
  });
  assert.equal(delExp.status, 200);
  const delExpAgain = await req(`/api/trips/${guestTripId}/expenses?expenseId=${encodeURIComponent(expId)}`, {
    method: "DELETE",
    headers: { Cookie: cookieHeader(jarB) },
  });
  assert.equal(delExpAgain.status, 404);

  // Collaborator B cannot remove collaborators (403); Owner A can remove B (200), then B loses access (403)
  const bRemoveCollabDenied = await req(
    `/api/trips/${guestTripId}/collaborators?email=${encodeURIComponent(emailB)}`,
    { method: "DELETE", headers: { Cookie: cookieHeader(jarB) } },
  );
  assert.equal(bRemoveCollabDenied.status, 403);

  const aRemoveCollabOk = await req(
    `/api/trips/${guestTripId}/collaborators?email=${encodeURIComponent(emailB)}`,
    { method: "DELETE", headers: { Cookie: cookieHeader(jarA) } },
  );
  assert.equal(aRemoveCollabOk.status, 200);

  const bAfterRemoval = await req(`/api/trips/${guestTripId}`, {
    headers: { Cookie: cookieHeader(jarB) },
  });
  assert.equal(bAfterRemoval.status, 403);

  // Invalid request bodies -> 400
  const badTripPayload = await req("/api/trips", {
    method: "POST",
    headers: { Cookie: cookieHeader(jarA) },
    body: JSON.stringify({ origin: "", destination: "Paris", budget: -50 }),
  });
  assert.equal(badTripPayload.status, 400);

  const badLoginJson = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not-valid-json",
  });
  assert.equal(badLoginJson.status, 400);

  // Rate limiting returns 429 with Retry-After header after repeated failed logins
  const rlEmail = `rl-${Date.now()}@example.com`;
  let saw429 = false;
  for (let i = 0; i < 12; i++) {
    const rlRes = await req("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: rlEmail, password: "WrongPassword123!" }),
    });
    if (rlRes.status === 429) {
      assert.ok(rlRes.headers.get("retry-after"), "429 response must include Retry-After header");
      saw429 = true;
      break;
    }
  }
  assert.equal(saw429, true, "expected 429 rate limit response on repeated login failures");

  // Owner revokes share token
  const revokeRes = await req(`/api/trips/${guestTripId}/share`, {
    method: "DELETE",
    headers: { Cookie: cookieHeader(jarA) },
  });
  assert.equal(revokeRes.status, 200);
  const afterRevoke = await req(`/api/share/${newToken}`);
  assert.equal(afterRevoke.status, 404);

  // Logout
  const logoutRes = await req("/api/auth/logout", {
    method: "POST",
    headers: { Cookie: cookieHeader(jarA) },
  });
  assert.equal(logoutRes.status, 200);

  console.log("ALL_API_SECURITY_INTEGRATION_TESTS_PASSED");
  } finally {
    try {
      if (createdTripId) {
        await prisma.trip.deleteMany({ where: { id: createdTripId } });
      }
      if (createdEmails.length > 0) {
        await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
      }
      const leftoverUsers = createdEmails.length
        ? await prisma.user.count({ where: { email: { in: createdEmails } } })
        : 0;
      const leftoverTrips = createdTripId
        ? await prisma.trip.count({ where: { id: createdTripId } })
        : 0;
      console.log(`CLEANUP_LEFTOVER_USERS=${leftoverUsers} CLEANUP_LEFTOVER_TRIPS=${leftoverTrips}`);
      assert.equal(leftoverUsers, 0, "leftover test users must be 0");
      assert.equal(leftoverTrips, 0, "leftover test trips must be 0");
    } finally {
      await prisma.$disconnect();
      mockRedis.close();
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
