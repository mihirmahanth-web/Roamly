export interface RateLimitResult {
  allowed: boolean;
  retryAfterSecs: number;
  unavailable?: boolean;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const globalRate = globalThis as unknown as {
  roamlyDevRateBuckets?: Map<string, Bucket>;
};

const devBuckets = (globalRate.roamlyDevRateBuckets ??= new Map<string, Bucket>());
const MAX_DEV_BUCKETS = 2000;

function checkLocalDevRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  if (devBuckets.size > MAX_DEV_BUCKETS) {
    for (const [k, v] of devBuckets.entries()) {
      if (now > v.resetAt) devBuckets.delete(k);
    }
  }
  const existing = devBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    devBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSecs: 0 };
  }
  if (existing.count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSecs: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSecs: 0 };
}

/**
 * Shared atomic rate limiter backed by Upstash Redis REST API.
 * In production, fails closed (unavailable: true -> HTTP 503) if Redis is
 * unconfigured or unreachable, rather than silently disabling rate limiting.
 */
export async function checkRateLimit(
  key: string,
  maxAttempts = 10,
  windowMs = 15 * 60 * 1000,
): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    if (process.env.NODE_ENV === "production") {
      console.error(
        "[rate-limit] UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be configured in production.",
      );
      return { allowed: false, retryAfterSecs: 60, unavailable: true };
    }
    return checkLocalDevRateLimit(key, maxAttempts, windowMs);
  }

  try {
    const namespacedKey = `roamly:rl:${key}`;
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", namespacedKey],
        ["PTTL", namespacedKey],
      ]),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Upstash returned ${res.status}`);
    }

    const data = (await res.json()) as Array<{ result?: number; error?: string }>;
    const count = Number(data?.[0]?.result ?? 0);
    let pttl = Number(data?.[1]?.result ?? -1);

    if (count === 1 || pttl < 0) {
      await fetch(`${url}/pexpire/${encodeURIComponent(namespacedKey)}/${windowMs}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      pttl = windowMs;
    }

    if (count > maxAttempts) {
      return {
        allowed: false,
        retryAfterSecs: Math.max(1, Math.ceil(pttl / 1000)),
      };
    }

    return { allowed: true, retryAfterSecs: 0 };
  } catch (err) {
    console.error(
      "[rate-limit] Upstash Redis request failed. Ensure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are valid.",
      err,
    );
    if (process.env.NODE_ENV === "production") {
      return { allowed: false, retryAfterSecs: 60, unavailable: true };
    }
    return checkLocalDevRateLimit(key, maxAttempts, windowMs);
  }
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
