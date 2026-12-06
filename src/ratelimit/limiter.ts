export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export interface RateLimiter {
  consume(key: string, now?: number): RateLimitResult;
  /** Number of keys currently holding state. */
  size(): number;
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  if (typeof options !== "object" || options === null || Array.isArray(options)) {
    throw new TypeError("options must be an object");
  }
  const { limit, windowMs } = options;
  if (!isPositiveSafeInteger(limit)) {
    throw new RangeError("options.limit must be a positive safe integer");
  }
  if (!isPositiveSafeInteger(windowMs)) {
    throw new RangeError("options.windowMs must be a positive safe integer");
  }

  // Keeps every resetAt (at most now + windowMs) a safe integer.
  const maxTimestamp = Number.MAX_SAFE_INTEGER - windowMs;
  const isValidTimestamp = (value: unknown): value is number =>
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= maxTimestamp;

  // Map instead of a plain object so keys like "__proto__" cannot touch Object.prototype.
  const entries = new Map<string, number[]>();
  let lastTriggerAt: number | undefined;
  // Every key the sweep has deleted had all of its requests expired by this time.
  let sweptThrough = 0;

  const isExpired = (ts: number, at: number): boolean => at - ts >= windowMs;

  function sweep(horizon: number): void {
    for (const [key, timestamps] of entries) {
      const newest = timestamps.at(-1);
      if (newest === undefined || isExpired(newest, horizon)) {
        entries.delete(key);
      }
    }
  }

  function maybeSweep(now: number): void {
    if (lastTriggerAt === undefined) {
      lastTriggerAt = now;
      return;
    }
    // Triggering on distance in either direction keeps one outlier timestamp from stopping future sweeps.
    if (Math.abs(now - lastTriggerAt) < windowMs) {
      return;
    }
    // Deleting against the older of two observed times means a single far-future value cannot
    // expire state that is still live at normal times.
    const horizon = Math.min(now, lastTriggerAt);
    sweep(horizon);
    sweptThrough = Math.max(sweptThrough, horizon);
    lastTriggerAt = now;
  }

  function deny(resetAt: number): RateLimitResult {
    return { allowed: false, remaining: 0, resetAt };
  }

  function consume(key: string, now?: number): RateLimitResult {
    const requested = now === undefined ? Date.now() : now;
    if (!isValidTimestamp(requested)) {
      return deny(Date.now() + windowMs);
    }
    if (typeof key !== "string" || key.length === 0) {
      return deny(requested + windowMs);
    }

    maybeSweep(requested);

    const existing = entries.get(key);
    if (existing === undefined && requested < sweptThrough) {
      // The sweep may have deleted this key while its requests were still live at `requested`.
      return deny(sweptThrough);
    }

    const timestamps = existing ?? [];
    const newest = timestamps.at(-1);
    // A clock that moved backwards must not make recorded requests look fresh or stale.
    const at = newest !== undefined && newest > requested ? newest : requested;

    const firstLive = timestamps.findIndex((ts) => !isExpired(ts, at));
    timestamps.splice(0, firstLive === -1 ? timestamps.length : firstLive);

    if (timestamps.length >= limit) {
      return deny((timestamps[0] ?? at) + windowMs);
    }

    timestamps.push(at);
    entries.set(key, timestamps);
    return {
      allowed: true,
      remaining: limit - timestamps.length,
      resetAt: (timestamps[0] ?? at) + windowMs,
    };
  }

  return {
    consume,
    size: () => entries.size,
  };
}
