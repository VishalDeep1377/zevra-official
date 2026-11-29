import { createClient } from '@/lib/supabase/server';
import type { PillarKey } from '@/lib/pillars/registry';
import {
  ALL_PILLAR_KEYS,
  getUserVaultQuota,
  type VaultQuotaSummary,
} from '@/lib/vault/quota';
import type { KnowledgeVaultItem, VaultSortOrder } from '../types';

export interface GetVaultItemsOptions {
  pillar?: PillarKey;
  q?: string;
  pinned?: boolean;
  sort?: VaultSortOrder;
  limit?: number;
}

export interface GetVaultItemsResult {
  items: KnowledgeVaultItem[];
  quota: VaultQuotaSummary | null;
  migrated: boolean;
}

export async function getUserVaultItems(
  userId: string,
  optionsOrPillar?: PillarKey | GetVaultItemsOptions
): Promise<GetVaultItemsResult> {
  const opts: GetVaultItemsOptions =
    typeof optionsOrPillar === 'string'
      ? { pillar: optionsOrPillar }
      : optionsOrPillar ?? {};

  try {
    const supabase = await createClient();
    const limit = Math.min(200, Math.max(1, opts.limit ?? 100));

    let query = supabase
      .from('knowledge_vault_items')
      .select('*')
      .eq('user_id', userId);

    if (opts.pillar && ALL_PILLAR_KEYS.includes(opts.pillar)) {
      query = query.or(`pillar_key.eq.${opts.pillar},source_pillar.eq.${opts.pillar}`);
    }

    if (opts.pinned === true) {
      query = query.eq('is_pinned', true);
    }

    if (opts.sort === 'oldest') {
      query = query.order('created_at', { ascending: true });
    } else if (opts.sort === 'largest') {
      query = query.order('byte_size', { ascending: false }).order('created_at', { ascending: false });
    } else {
      query = query.order('is_pinned', { ascending: false }).order('created_at', { ascending: false });
    }

    query = query.limit(limit);

    const [{ data, error }, quota] = await Promise.all([
      query,
      getUserVaultQuota(supabase, userId),
    ]);

    if (error) {
      return { items: [], quota, migrated: false };
    }

    let items = (data ?? []) as KnowledgeVaultItem[];

    const q = opts.q?.trim().toLowerCase();
    if (q) {
      items = items.filter((item) => {
        const inTitle = item.title?.toLowerCase().includes(q);
        const inSummary = item.summary?.toLowerCase().includes(q);
        const inContent = item.content_md?.toLowerCase().includes(q);
        const inTags = Array.isArray(item.tags) && item.tags.some((t) => t.toLowerCase().includes(q));
        return Boolean(inTitle || inSummary || inContent || inTags);
      });
    }

    return {
      items,
      quota,
      migrated: true,
    };
  } catch {
    return { items: [], quota: null, migrated: false };
  }
}
