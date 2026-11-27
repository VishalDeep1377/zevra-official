import { createClient } from '@/lib/supabase/server';
import type { PillarKey } from '@/lib/pillars/registry';
import type { KnowledgeVaultItem } from '../types';

export async function getUserVaultItems(
  userId: string,
  pillar?: PillarKey
): Promise<{ items: KnowledgeVaultItem[]; migrated: boolean }> {
  try {
    const supabase = await createClient();
    let query = supabase
      .from('knowledge_vault_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (pillar) {
      query = query.eq('source_pillar', pillar);
    }

    const { data, error } = await query;
    if (error) {
      return { items: [], migrated: false };
    }

    return {
      items: (data ?? []) as KnowledgeVaultItem[],
      migrated: true,
    };
  } catch {
    return { items: [], migrated: false };
  }
}
