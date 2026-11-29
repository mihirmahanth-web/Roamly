import { cookies } from "next/headers";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from "./crypto";

export const SESSION_COOKIE_NAME = "roamly_session";

export { hashPassword, verifyPassword, signSessionToken, verifySessionToken };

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
