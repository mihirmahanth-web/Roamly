import { NextResponse } from "next/server";
import { findUserByEmail } from "@/lib/db/store";
import {
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth/session";
import { MAX_PASSWORD_LENGTH, SessionConfigError } from "@/lib/auth/crypto";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const { email, password } = body as Record<string, unknown>;
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    email.trim().length > 254 ||
    !EMAIL_RE.test(email.trim()) ||
    password.length === 0 ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return NextResponse.json(
      { error: "Valid email and password are required" },
      { status: 400 },
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const ip = getClientIp(req);

  const ipRate = await checkRateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000);
  if (ipRate.unavailable) {
    return NextResponse.json(
      { error: "Authentication rate limiting is temporarily unavailable" },
      { status: 503 },
    );
  }
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Try again in ${ipRate.retryAfterSecs}s.` },
      { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSecs) } },
    );
  }

  const acctRate = await checkRateLimit(
    `login:acct:${normalizedEmail}`,
    10,
    15 * 60 * 1000,
  );
  if (acctRate.unavailable) {
    return NextResponse.json(
      { error: "Authentication rate limiting is temporarily unavailable" },
      { status: 503 },
    );
  }
  if (!acctRate.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Try again in ${acctRate.retryAfterSecs}s.` },
      { status: 429, headers: { "Retry-After": String(acctRate.retryAfterSecs) } },
    );
  }

  try {
    const user = await findUserByEmail(normalizedEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const token = signSessionToken({ userId: user.id, email: user.email, name: user.name });
    const response = NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name },
    });
    setSessionCookie(response, token);
    return response;
  } catch (err) {
    if (err instanceof SessionConfigError) {
      console.error("[/api/auth/login] Session configuration error:", err.message);
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }
    console.error("[/api/auth/login]", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
