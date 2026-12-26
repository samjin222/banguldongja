import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

/**
 * IP 기준 Rate Limit + 24시간 캐시용 Redis 헬퍼.
 * - UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN 이 있으면 Upstash Redis 사용
 * - 없으면(첫 배포·로컬 개발) 인스턴스별 인메모리 제한으로 대체 (fail-open과 함께 최소 방어)
 */

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "anonymous";
}

let redisClient: Redis | null | undefined;

export function getRedisClient(): Redis | null {
  if (redisClient !== undefined) return redisClient;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    redisClient = null;
    return null;
  }
  try {
    redisClient = new Redis({ url, token });
  } catch (err) {
    console.error("[upstash] Redis 초기화 실패:", err);
    redisClient = null;
  }
  return redisClient;
}

export interface RateLimitResult {
  success: boolean;
  retryAfterSec: number;
  backend: "redis" | "memory";
}

const limiters = new Map<string, Ratelimit>();
const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

function checkMemoryLimit(prefix: string, identifier: string, limitPerMinute: number): RateLimitResult {
  const now = Date.now();
  if (memoryBuckets.size > 5000) memoryBuckets.clear(); // 메모리 무한 증가 방지
  const key = `${prefix}:${identifier}`;
  const bucket = memoryBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return { success: true, retryAfterSec: 0, backend: "memory" };
  }
  if (bucket.count >= limitPerMinute) {
    return {
      success: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      backend: "memory",
    };
  }
  bucket.count += 1;
  return { success: true, retryAfterSec: 0, backend: "memory" };
}

export async function checkRateLimit(
  prefix: string,
  identifier: string,
  limitPerMinute = 10
): Promise<RateLimitResult> {
  const redis = getRedisClient();
  if (redis) {
    try {
      let limiter = limiters.get(prefix);
      if (!limiter) {
        limiter = new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(limitPerMinute, "1 m"),
          prefix,
          analytics: false,
        });
        limiters.set(prefix, limiter);
      }
      const res = await limiter.limit(identifier);
      return {
        success: res.success,
        retryAfterSec: res.success ? 0 : Math.max(1, Math.ceil((res.reset - Date.now()) / 1000)),
        backend: "redis",
      };
    } catch (err) {
      // Redis 일시 장애 시 로깅 후 메모리 제한으로 대체(fail-open)
      console.error(`[rateLimit:${prefix}] Redis 오류 — 메모리 제한으로 대체:`, err);
    }
  }
  return checkMemoryLimit(prefix, identifier, limitPerMinute);
}
