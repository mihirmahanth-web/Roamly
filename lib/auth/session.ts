import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  SESSION_TTL_MS,
} from "./crypto";

export const SESSION_COOKIE_NAME = "roamly_session";

export { hashPassword, verifyPassword, signSessionToken, verifySessionToken };

function baseCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    ...baseCookieOptions(),
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    ...baseCookieOptions(),
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<{
  userId: string;
  email: string;
  name: string;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
