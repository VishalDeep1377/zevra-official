import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import type { NextRequest } from 'next/server';

export type RateLimitTier =
  | 'authLoginIdentifier'
  | 'authLoginIp'
  | 'authSignup'
  | 'authReset'
  | 'apiJoin'
  | 'dashboardApi'
  | 'discoveryAgents'
  | 'intelligenceChat'
  | 'intelligenceCompare'
  | 'intelligenceUpload'
  | 'intelligenceVerify'
  | 'settingsMutation'
  | 'settingsSensitive'
  | 'settingsExport'
  | 'settingsDelete'
  | 'notificationsRead'
  | 'notificationsMutation'
  | 'notificationsPrefs'
  | 'notificationsTest'
  | 'adminAnnouncements';

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number; // Unix timestamp in milliseconds
  retryAfter: number; // Seconds
}

interface TierConfig {
  requests: number;
  windowMs: number;
  windowLabel: '1 m' | '5 m' | '10 m' | '15 m' | '30 m' | '60 m';
  prefix: string;
}

const TIER_CONFIGS: Record<RateLimitTier, TierConfig> = {
  authLoginIdentifier: {
    requests: 5,
    windowMs: 15 * 60 * 1000,
    windowLabel: '15 m',
    prefix: 'rl:auth:login:id',
  },
  authLoginIp: {
    requests: 20,
    windowMs: 15 * 60 * 1000,
    windowLabel: '15 m',
    prefix: 'rl:auth:login:ip',
  },
  authSignup: {
    requests: 3,
    windowMs: 30 * 60 * 1000,
    windowLabel: '30 m',
    prefix: 'rl:auth:signup',
  },
  authReset: {
    requests: 3,
    windowMs: 30 * 60 * 1000,
    windowLabel: '30 m',
    prefix: 'rl:auth:reset',
  },
  apiJoin: {
    requests: 5,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:api:join',
  },
  dashboardApi: {
    requests: 120,
    windowMs: 60 * 1000,
    windowLabel: '1 m',
    prefix: 'rl:dashboard:api',
  },
  discoveryAgents: {
    requests: 12,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:discovery:agents',
  },
  intelligenceChat: {
    requests: 25,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:intel:chat',
  },
  intelligenceCompare: {
    requests: 10,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:intel:compare',
  },
  intelligenceUpload: {
    requests: 10,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:intel:upload',
  },
  intelligenceVerify: {
    requests: 12,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:intel:verify',
  },
  settingsMutation: {
    requests: 20,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:settings:mutation',
  },
  settingsSensitive: {
    requests: 5,
    windowMs: 15 * 60 * 1000,
    windowLabel: '15 m',
    prefix: 'rl:settings:sensitive',
  },
  settingsExport: {
    requests: 3,
    windowMs: 60 * 60 * 1000,
    windowLabel: '60 m',
    prefix: 'rl:settings:export',
  },
  settingsDelete: {
    requests: 3,
    windowMs: 30 * 60 * 1000,
    windowLabel: '30 m',
    prefix: 'rl:settings:delete',
  },
  notificationsRead: {
    requests: 120,
    windowMs: 60 * 1000,
    windowLabel: '1 m',
    prefix: 'rl:notif:read',
  },
  notificationsMutation: {
    requests: 30,
    windowMs: 5 * 60 * 1000,
    windowLabel: '5 m',
    prefix: 'rl:notif:mut',
  },
  notificationsPrefs: {
    requests: 20,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:notif:prefs',
  },
  notificationsTest: {
    requests: 3,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:notif:test',
  },
  adminAnnouncements: {
    requests: 5,
    windowMs: 10 * 60 * 1000,
    windowLabel: '10 m',
    prefix: 'rl:admin:announce',
  },
};

// Local development-only in-memory fallback (never used when Redis is configured)
const devMemoryStore = new Map<string, number[]>();
let devFallbackWarned = false;

export function getRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

const upstashLimiters = new Map<RateLimitTier, Ratelimit>();

function getUpstashLimiter(tier: RateLimitTier): Ratelimit | null {
  const cached = upstashLimiters.get(tier);
  if (cached) return cached;

  const redis = getRedisClient();
  if (!redis) return null;

  const cfg = TIER_CONFIGS[tier];
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(cfg.requests, cfg.windowLabel),
    prefix: cfg.prefix,
    analytics: true,
  });
  upstashLimiters.set(tier, limiter);
  return limiter;
}

export function getClientIp(request: Request | NextRequest): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return '127.0.0.1';
}

export async function checkRateLimit(
  tier: RateLimitTier,
  identifier: string
): Promise<RateLimitResult> {
  const cfg = TIER_CONFIGS[tier];
  const upstash = getUpstashLimiter(tier);

  if (upstash) {
    try {
      const res = await upstash.limit(identifier);
      const retryAfter = Math.max(1, Math.ceil((res.reset - Date.now()) / 1000));
      return {
        success: res.success,
        limit: res.limit,
        remaining: res.remaining,
        reset: res.reset,
        retryAfter,
      };
    } catch (err) {
      console.error(`[ratelimit:${tier}] Upstash error, failing open:`, err);
      return {
        success: true,
        limit: cfg.requests,
        remaining: cfg.requests,
        reset: Date.now() + cfg.windowMs,
        retryAfter: 0,
      };
    }
  }

  // Only allow in-memory fallback in local development
  if (process.env.NODE_ENV === 'development') {
    if (!devFallbackWarned) {
      devFallbackWarned = true;
      console.warn(
        '[ratelimit] UPSTASH_REDIS_REST_URL/TOKEN not set — using local dev in-memory fallback.'
      );
    }

    const now = Date.now();
    const key = `${cfg.prefix}:${identifier}`;
    const timestamps = (devMemoryStore.get(key) ?? []).filter(
      (ts) => now - ts < cfg.windowMs
    );

    if (timestamps.length >= cfg.requests) {
      const oldest = timestamps[0] ?? now;
      const reset = oldest + cfg.windowMs;
      return {
        success: false,
        limit: cfg.requests,
        remaining: 0,
        reset,
        retryAfter: Math.max(1, Math.ceil((reset - now) / 1000)),
      };
    }

    timestamps.push(now);
    devMemoryStore.set(key, timestamps);
    return {
      success: true,
      limit: cfg.requests,
      remaining: Math.max(0, cfg.requests - timestamps.length),
      reset: now + cfg.windowMs,
      retryAfter: 0,
    };
  }

  // Production without Redis configured: log warning and fail open rather than crashing
  console.error(
    `[ratelimit:${tier}] Upstash Redis env vars missing in production. Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.`
  );
  return {
    success: true,
    limit: cfg.requests,
    remaining: cfg.requests,
    reset: Date.now() + cfg.windowMs,
    retryAfter: 0,
  };
}

export function buildRateLimitHeaders(res: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(res.limit),
    'X-RateLimit-Remaining': String(res.remaining),
    'X-RateLimit-Reset': String(Math.ceil(res.reset / 1000)),
  };
  if (!res.success && res.retryAfter > 0) {
    headers['Retry-After'] = String(res.retryAfter);
  }
  return headers;
}
