import type { SupabaseClient } from "@supabase/supabase-js";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const memoryBuckets = new Map<string, { count: number; windowStartMs: number }>();

function checkInMemoryRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const existing = memoryBuckets.get(key);

  if (!existing || existing.windowStartMs + windowMs <= now) {
    memoryBuckets.set(key, { count: 1, windowStartMs: now });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: 0,
    };
  }

  existing.count += 1;
  if (existing.count > maxRequests) {
    const elapsedSec = Math.floor((now - existing.windowStartMs) / 1000);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, windowSeconds - elapsedSec),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSeconds: 0,
  };
}

export function resetInMemoryRateLimitsForTest(): void {
  memoryBuckets.clear();
}

export async function enforceRateLimit(
  supabaseAdmin: SupabaseClient | null,
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  if (!supabaseAdmin) {
    return checkInMemoryRateLimit(key, maxRequests, windowSeconds);
  }

  try {
    const { data, error } = await supabaseAdmin.rpc("check_rate_limit", {
      p_key: key,
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
    });

    if (!error && Array.isArray(data) && data.length > 0) {
      const row = data[0] as {
        allowed: boolean;
        remaining: number;
        retry_after_seconds: number;
      };
      return {
        allowed: Boolean(row.allowed),
        remaining: Number(row.remaining ?? 0),
        retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
      };
    }
  } catch {
    // Fallback to in-memory limiter if RPC isn't available yet
  }

  return checkInMemoryRateLimit(key, maxRequests, windowSeconds);
}
