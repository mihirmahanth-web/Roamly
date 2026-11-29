interface Bucket {
  count: number;
  resetAt: number;
}

const globalRate = globalThis as unknown as {
  roamlyRateBuckets?: Map<string, Bucket>;
};

const buckets = (globalRate.roamlyRateBuckets ??= new Map<string, Bucket>());

export function checkRateLimit(
  key: string,
  maxAttempts = 10,
  windowMs = 15 * 60 * 1000,
): { allowed: boolean; retryAfterSecs: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || now > existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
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
