import { createClient } from '@/lib/supabase/server';
import {
  FALLBACK_DISCOVERY_ITEMS,
  FALLBACK_DISCOVERY_WORKFLOWS,
} from '../data/fallback-catalog';
import type {
  DiscoveryAgentRunSummary,
  DiscoveryCatalogItem,
  DiscoveryItemType,
  DiscoveryWorkflow,
  PricingTier,
} from '../types';

export interface CatalogQueryFilters {
  query?: string;
  itemType?: DiscoveryItemType | 'all';
  pricingTier?: PricingTier | 'all';
  category?: string;
}

export interface CatalogResult {
  items: DiscoveryCatalogItem[];
  workflows: DiscoveryWorkflow[];
  source: 'supabase' | 'fallback_seed';
}

function filterFallbackItems(
  items: DiscoveryCatalogItem[],
  filters: CatalogQueryFilters
): DiscoveryCatalogItem[] {
  const q = filters.query?.trim().toLowerCase() ?? '';
  return items.filter((item) => {
    if (filters.itemType && filters.itemType !== 'all' && item.item_type !== filters.itemType) {
      return false;
    }
    if (
      filters.pricingTier &&
      filters.pricingTier !== 'all' &&
      item.pricing_tier !== filters.pricingTier
    ) {
      return false;
    }
    if (
      filters.category &&
      filters.category !== 'all' &&
      item.category.toLowerCase() !== filters.category.toLowerCase()
    ) {
      return false;
    }
    if (q) {
      const haystack = [
        item.name,
        item.vendor,
        item.category,
        item.tagline,
        ...(item.capabilities.tasks ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export async function loadDiscoveryCatalog(
  filters: CatalogQueryFilters = {}
): Promise<CatalogResult> {
  try {
    const supabase = await createClient();
    const [{ data: dbItems, error: itemsErr }, { data: dbWorkflows, error: wfErr }] =
      await Promise.all([
        supabase
          .from('discovery_items')
          .select('*')
          .order('trending_score', { ascending: false }),
        supabase.from('discovery_workflows').select('*'),
      ]);

    if (!itemsErr && dbItems && dbItems.length > 0) {
      const items = filterFallbackItems(dbItems as DiscoveryCatalogItem[], filters);
      const workflows =
        !wfErr && dbWorkflows ? (dbWorkflows as DiscoveryWorkflow[]) : FALLBACK_DISCOVERY_WORKFLOWS;
      return { items, workflows, source: 'supabase' };
    }
  } catch {
    // Fallback to verified TypeScript seed if Supabase migration/seed hasn't run yet
  }

  return {
    items: filterFallbackItems(FALLBACK_DISCOVERY_ITEMS, filters),
    workflows: FALLBACK_DISCOVERY_WORKFLOWS,
    source: 'fallback_seed',
  };
}

export async function getUserDiscoveryBookmarks(userId: string): Promise<string[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('discovery_bookmarks')
      .select('item_slug')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map((row) => String(row.item_slug));
  } catch {
    return [];
  }
}

export async function getRecentDiscoveryRuns(
  userId: string,
  limit = 5
): Promise<DiscoveryAgentRunSummary[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('discovery_agent_runs')
      .select('id, query, cached, total_duration_ms, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error || !data) return [];
    return data as DiscoveryAgentRunSummary[];
  } catch {
    return [];
  }
}

export async function getActiveWorkspaceId(userId: string): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('workspaces')
      .select('id')
      .eq('owner_id', userId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    return String(data.id);
  } catch {
    return null;
  }
}
