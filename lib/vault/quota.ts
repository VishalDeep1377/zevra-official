import type { SupabaseClient } from '@supabase/supabase-js';
import type { PillarKey } from '@/lib/pillars/registry';

export const VAULT_FREE_LIMIT_BYTES = 104_857_600; // 100 MB
export const VAULT_FREE_LIMIT_ITEMS = 1_000;

export const VAULT_PRO_LIMIT_BYTES = 1_073_741_824; // 1 GB
export const VAULT_PRO_LIMIT_ITEMS = 10_000;

export const ALL_PILLAR_KEYS: readonly PillarKey[] = [
  'intelligence',
  'discovery',
  'learning',
  'development',
  'creativity',
  'research',
  'automation',
  'community',
] as const;

export interface PillarStorageUsage {
  count: number;
  bytes: number;
}

export interface VaultQuotaSummary {
  planTier: 'free' | 'pro';
  usedBytes: number;
  usedItems: number;
  limitBytes: number;
  limitItems: number;
  percentUsed: number;
  byPillar: Record<PillarKey, PillarStorageUsage>;
}

export function createEmptyPillarUsage(): Record<PillarKey, PillarStorageUsage> {
  return {
    intelligence: { count: 0, bytes: 0 },
    discovery: { count: 0, bytes: 0 },
    learning: { count: 0, bytes: 0 },
    development: { count: 0, bytes: 0 },
    creativity: { count: 0, bytes: 0 },
    research: { count: 0, bytes: 0 },
    automation: { count: 0, bytes: 0 },
    community: { count: 0, bytes: 0 },
  };
}

export function computeUtf8ByteSize(input: {
  title?: string | null;
  summary?: string | null;
  contentMd?: string | null;
  payload?: Record<string, unknown> | null;
}): number {
  const encoder = new TextEncoder();
  const payloadStr = input.payload ? JSON.stringify(input.payload) : '{}';
  return (
    encoder.encode(input.title ?? '').length +
    encoder.encode(input.summary ?? '').length +
    encoder.encode(input.contentMd ?? '').length +
    encoder.encode(payloadStr).length
  );
}

export async function getUserVaultQuota(
  supabase: SupabaseClient,
  userId: string
): Promise<VaultQuotaSummary> {
  const byPillar = createEmptyPillarUsage();

  // Determine plan tier (Pro / Enterprise / Admin -> 1 GB & 10,000 items; Free -> 100 MB & 1,000 items)
  let isPro = false;
  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('plan_tier, role')
      .eq('id', userId)
      .maybeSingle();

    if (
      profile?.plan_tier === 'pro' ||
      profile?.plan_tier === 'enterprise' ||
      profile?.role === 'admin'
    ) {
      isPro = true;
    }
  } catch {
    // Non-fatal fallback to Free tier
  }

  const limitBytes = isPro ? VAULT_PRO_LIMIT_BYTES : VAULT_FREE_LIMIT_BYTES;
  const limitItems = isPro ? VAULT_PRO_LIMIT_ITEMS : VAULT_FREE_LIMIT_ITEMS;

  let usedBytes = 0;
  let usedItems = 0;

  try {
    const { data: rows, error } = await supabase
      .from('knowledge_vault_items')
      .select('pillar_key, source_pillar, byte_size, title, summary, content_md, payload')
      .eq('user_id', userId);

    if (!error && Array.isArray(rows)) {
      for (const row of rows) {
        const rawPillar = (row.pillar_key ?? row.source_pillar) as PillarKey;
        const pillar: PillarKey = ALL_PILLAR_KEYS.includes(rawPillar)
          ? rawPillar
          : 'intelligence';

        const rowBytes =
          typeof row.byte_size === 'number' && row.byte_size > 0
            ? row.byte_size
            : computeUtf8ByteSize({
                title: row.title as string | null,
                summary: row.summary as string | null,
                contentMd: row.content_md as string | null,
                payload: (row.payload as Record<string, unknown> | null) ?? {},
              });

        usedBytes += rowBytes;
        usedItems += 1;
        byPillar[pillar].count += 1;
        byPillar[pillar].bytes += rowBytes;
      }
    }
  } catch {
    // Non-fatal if table not yet migrated
  }

  const percentUsed =
    limitBytes > 0 ? Math.min(100, Number(((usedBytes / limitBytes) * 100).toFixed(2))) : 0;

  return {
    planTier: isPro ? 'pro' : 'free',
    usedBytes,
    usedItems,
    limitBytes,
    limitItems,
    percentUsed,
    byPillar,
  };
}
