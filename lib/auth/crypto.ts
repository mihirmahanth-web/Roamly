import crypto from "crypto";

export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
export const MIN_SECRET_LENGTH = 32;
export const MAX_PASSWORD_LENGTH = 128;

export class SessionConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SessionConfigError";
  }
}

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.trim().length < MIN_SECRET_LENGTH) {
    throw new SessionConfigError(
      "SESSION_SECRET must be configured and at least 32 characters long.",
    );
  }
  return secret;
}

export function hashPassword(password: string): string {
  if (typeof password !== "string" || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error("Invalid password length");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > MAX_PASSWORD_LENGTH ||
    typeof stored !== "string"
  ) {
    return false;
  }
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHash] = parts;
  if (!/^[0-9a-f]{32}$/i.test(salt) || !/^[0-9a-f]{128}$/i.test(originalHash)) {
    return false;
  }
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const originalBuf = Buffer.from(originalHash, "hex");
    if (derived.length !== originalBuf.length) return false;
    return crypto.timingSafeEqual(derived, originalBuf);
  } catch {
    return false;
  }
}

export function hashOpaqueToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function verifyOpaqueToken(token: string, expectedHash: string): boolean {
  if (typeof token !== "string" || typeof expectedHash !== "string" || !token) {
    return false;
  }
  const actualHex = hashOpaqueToken(token);
  const actualBuf = Buffer.from(actualHex, "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");
  if (actualBuf.length !== expectedBuf.length || expectedBuf.length !== 32) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function signSessionToken(payload: {
  userId: string;
  email: string;
  name: string;
}): string {
  if (
    typeof payload.userId !== "string" ||
    !payload.userId ||
    typeof payload.email !== "string" ||
    !payload.email ||
    typeof payload.name !== "string" ||
    !payload.name
  ) {
    throw new Error("Invalid session payload");
  }
  const data = Buffer.from(
    JSON.stringify({
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      exp: Date.now() + SESSION_TTL_MS,
    }),
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(
  token: string,
): { userId: string; email: string; name: string } | null {
  if (typeof token !== "string" || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  let secret: string;
  try {
    secret = getSecret();
  } catch {
    return null;
  }

  const expectedSig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
    if (
      typeof parsed.userId !== "string" ||
      !parsed.userId ||
      typeof parsed.email !== "string" ||
      !parsed.email ||
      typeof parsed.name !== "string" ||
      !parsed.name ||
      typeof parsed.exp !== "number" ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return { userId: parsed.userId, email: parsed.email, name: parsed.name };
  } catch {
    return null;
  }
}
