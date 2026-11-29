import { NextResponse } from "next/server";
import { createUser, findUserByEmail } from "@/lib/db/store";
import {
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/auth/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rate = checkRateLimit(`signup:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many signup attempts. Try again in ${rate.retryAfterSecs}s.` },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSecs) } },
      );
    }

    const { name, email, password } = await req.json();

    if (!email || !password || password.length < 8) {
      return NextResponse.json(
        { error: "Invalid email or password (min 8 chars)" },
        { status: 400 },
      );
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 },
      );
    }

    const displayName = (name && String(name).trim()) || String(email).split("@")[0];
    const passwordHash = hashPassword(password);
    const user = await createUser({ email, name: displayName, passwordHash });

    const token = signSessionToken({ userId: user.id, email: user.email, name: user.name });
    const response = NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      sameSite: "lax",
    });

    return response;
  } catch (err) {
    console.error("[/api/auth/signup]", err);
    return NextResponse.json({ error: "Sign up failed" }, { status: 500 });
  }
}
