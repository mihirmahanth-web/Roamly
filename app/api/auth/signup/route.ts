import { NextResponse } from "next/server";
import { createUser, DuplicateUserError, findUserByEmail } from "@/lib/db/store";
import {
  hashPassword,
  setSessionCookie,
  signSessionToken,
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

  const { name, email, password } = body as Record<string, unknown>;
  if (
    typeof email !== "string" ||
    !email.trim() ||
    email.trim().length > 254 ||
    !EMAIL_RE.test(email.trim()) ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return NextResponse.json(
      { error: "Valid email and password (8 to 128 characters) are required" },
      { status: 400 },
    );
  }

  if (name !== undefined && (typeof name !== "string" || name.trim().length > 100)) {
    return NextResponse.json(
      { error: "Name must be a string up to 100 characters" },
      { status: 400 },
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const ip = getClientIp(req);

  const ipRate = await checkRateLimit(`signup:ip:${ip}`, 10, 15 * 60 * 1000);
  if (ipRate.unavailable) {
    return NextResponse.json(
      { error: "Authentication rate limiting is temporarily unavailable" },
      { status: 503 },
    );
  }
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: `Too many signup attempts. Try again in ${ipRate.retryAfterSecs}s.` },
      { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSecs) } },
    );
  }

  const acctRate = await checkRateLimit(
    `signup:acct:${normalizedEmail}`,
    5,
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
      { error: `Too many signup attempts. Try again in ${acctRate.retryAfterSecs}s.` },
      { status: 429, headers: { "Retry-After": String(acctRate.retryAfterSecs) } },
    );
  }

  try {
    const existing = await findUserByEmail(normalizedEmail);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 },
      );
    }

    const displayName =
      typeof name === "string" && name.trim()
        ? name.trim()
        : normalizedEmail.split("@")[0];
    const passwordHash = hashPassword(password);
    const user = await createUser({
      email: normalizedEmail,
      name: displayName,
      passwordHash,
    });

    const token = signSessionToken({ userId: user.id, email: user.email, name: user.name });
    const response = NextResponse.json(
      { user: { id: user.id, email: user.email, name: user.name } },
      { status: 200 },
    );
    setSessionCookie(response, token);
    return response;
  } catch (err) {
    if (err instanceof DuplicateUserError) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 },
      );
    }
    if (err instanceof SessionConfigError) {
      console.error("[/api/auth/signup] Session configuration error:", err.message);
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }
    console.error("[/api/auth/signup]", err);
    return NextResponse.json({ error: "Sign up failed" }, { status: 500 });
  }
}
