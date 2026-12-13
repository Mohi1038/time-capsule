import type { NextRequest } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseBackendEnabled,
} from "@/lib/supabase/client";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || now >= existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 2000) {
      for (const [k, b] of buckets.entries()) {
        if (now >= b.resetAt) buckets.delete(k);
      }
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function checkRateLimitAsync(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  if (!isSupabaseBackendEnabled()) {
    return checkRateLimit(key, maxRequests, windowMs);
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return checkRateLimit(key, maxRequests, windowMs);

  try {
    const now = Date.now();
    const { data, error } = await admin
      .from("tc_rate_limits")
      .select("count, reset_at")
      .eq("key", key)
      .maybeSingle();

    if (error) {
      return checkRateLimit(key, maxRequests, windowMs);
    }

    const resetMs = data?.reset_at ? Date.parse(data.reset_at) : 0;
    if (!data || !Number.isFinite(resetMs) || now >= resetMs) {
      const nextReset = new Date(now + windowMs).toISOString();
      await admin.from("tc_rate_limits").upsert({
        key,
        count: 1,
        reset_at: nextReset,
      });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (data.count >= maxRequests) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((resetMs - now) / 1000)),
      };
    }

    await admin
      .from("tc_rate_limits")
      .update({ count: data.count + 1 })
      .eq("key", key);
    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    return checkRateLimit(key, maxRequests, windowMs);
  }
}
