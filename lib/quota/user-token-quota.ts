import type { User } from '@supabase/supabase-js';
import { ensureUserProfile } from '@/features/intelligence/services/repository';
import { getRedisClient } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';
import {
  DEFAULT_DAILY_TOKEN_LIMIT,
  formatTimeUntilReset,
  type UserTokenQuota,
} from './types';

export { DEFAULT_DAILY_TOKEN_LIMIT, formatTimeUntilReset, type UserTokenQuota };
const WINDOW_MS = 24 * 60 * 60 * 1000;

interface QuotaRpcRow {
  allowed?: boolean;
  tokens_used: number;
  token_limit: number;
  remaining: number;
  resets_at: string;
  is_exhausted: boolean;
}

function mapRpcRow(row: QuotaRpcRow): UserTokenQuota {
  return {
    tokensUsed: Number(row.tokens_used ?? 0),
    tokenLimit: Number(row.token_limit ?? DEFAULT_DAILY_TOKEN_LIMIT),
    remaining: Number(row.remaining ?? 0),
    resetsAt: String(row.resets_at ?? new Date(Date.now() + WINDOW_MS).toISOString()),
    isExhausted: Boolean(row.is_exhausted),
  };
}

export function estimateTokensFromChars(charCount: number): number {
  return Math.max(1, Math.ceil(charCount / 4));
}

async function getRedisFallbackQuota(userId: string): Promise<UserTokenQuota> {
  const redis = getRedisClient();
  const key = `quota:user:v1:${userId}`;
  const defaultResets = new Date(Date.now() + WINDOW_MS).toISOString();

  if (redis) {
    try {
      const stored = await redis.get<{ tokensUsed: number; resetsAt: string }>(key);
      if (stored && new Date(stored.resetsAt).getTime() > Date.now()) {
        const used = Math.min(DEFAULT_DAILY_TOKEN_LIMIT, Math.max(0, stored.tokensUsed));
        return {
          tokensUsed: used,
          tokenLimit: DEFAULT_DAILY_TOKEN_LIMIT,
          remaining: Math.max(0, DEFAULT_DAILY_TOKEN_LIMIT - used),
          resetsAt: stored.resetsAt,
          isExhausted: used >= DEFAULT_DAILY_TOKEN_LIMIT,
        };
      }
    } catch {
      // Non-fatal
    }
  }

  return {
    tokensUsed: 0,
    tokenLimit: DEFAULT_DAILY_TOKEN_LIMIT,
    remaining: DEFAULT_DAILY_TOKEN_LIMIT,
    resetsAt: defaultResets,
    isExhausted: false,
  };
}

async function consumeRedisFallbackQuota(
  userId: string,
  delta: number
): Promise<{ allowed: boolean; quota: UserTokenQuota }> {
  const current = await getRedisFallbackQuota(userId);
  if (current.isExhausted) {
    return { allowed: false, quota: current };
  }

  const nextUsed = Math.min(current.tokenLimit, current.tokensUsed + Math.max(0, delta));
  const nextQuota: UserTokenQuota = {
    tokensUsed: nextUsed,
    tokenLimit: current.tokenLimit,
    remaining: Math.max(0, current.tokenLimit - nextUsed),
    resetsAt: current.resetsAt,
    isExhausted: nextUsed >= current.tokenLimit,
  };

  const redis = getRedisClient();
  if (redis) {
    try {
      const ttlSeconds = Math.max(
        60,
        Math.ceil((new Date(current.resetsAt).getTime() - Date.now()) / 1000)
      );
      await redis.set(
        `quota:user:v1:${userId}`,
        { tokensUsed: nextUsed, resetsAt: current.resetsAt },
        { ex: ttlSeconds }
      );
    } catch {
      // Non-fatal
    }
  }

  return { allowed: true, quota: nextQuota };
}

export async function getUserQuota(user: User): Promise<UserTokenQuota> {
  try {
    await ensureUserProfile(user);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('get_user_token_quota');
    const row = Array.isArray(data) ? (data[0] as QuotaRpcRow | undefined) : undefined;
    if (!error && row) {
      return mapRpcRow(row);
    }
  } catch {
    // Fallback to Redis
  }

  return getRedisFallbackQuota(user.id);
}

export async function assertQuotaAvailable(
  user: User
): Promise<{ allowed: boolean; quota: UserTokenQuota }> {
  const quota = await getUserQuota(user);
  return { allowed: !quota.isExhausted, quota };
}

export async function consumeQuotaTokens(
  user: User,
  tokens: number
): Promise<{ allowed: boolean; quota: UserTokenQuota }> {
  const safeTokens = Math.max(1, Math.round(tokens));
  try {
    await ensureUserProfile(user);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('consume_user_tokens', {
      p_tokens: safeTokens,
    });
    const row = Array.isArray(data) ? (data[0] as QuotaRpcRow | undefined) : undefined;
    if (!error && row) {
      return {
        allowed: Boolean(row.allowed ?? !row.is_exhausted),
        quota: mapRpcRow(row),
      };
    }
  } catch {
    // Fallback to Redis
  }

  return consumeRedisFallbackQuota(user.id, safeTokens);
}
