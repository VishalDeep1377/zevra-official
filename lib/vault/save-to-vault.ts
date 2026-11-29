import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { KnowledgeVaultItem } from '@/features/vault/types';
import {
  ALL_PILLAR_KEYS,
  computeUtf8ByteSize,
  getUserVaultQuota,
  type VaultQuotaSummary,
} from './quota';

export const SaveToVaultInputSchema = z.object({
  pillarKey: z.enum([
    ALL_PILLAR_KEYS[0],
    ALL_PILLAR_KEYS[1],
    ALL_PILLAR_KEYS[2],
    ALL_PILLAR_KEYS[3],
    ALL_PILLAR_KEYS[4],
    ALL_PILLAR_KEYS[5],
    ALL_PILLAR_KEYS[6],
    ALL_PILLAR_KEYS[7],
  ]),
  itemType: z.string().trim().min(1).max(60).default('note'),
  title: z.string().trim().min(1).max(240),
  summary: z.string().trim().max(1000).optional().default(''),
  contentMd: z.string().max(250_000).optional().nullable(),
  payload: z.record(z.string(), z.unknown()).optional().default({}),
  tags: z.array(z.string().trim().min(1).max(40)).max(16).optional().default([]),
  isPinned: z.boolean().optional().default(false),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
  dedupeKey: z.string().trim().min(1).max(200).optional().nullable(),
  workspaceId: z.string().uuid().optional().nullable(),
});

export type SaveToVaultInput = z.input<typeof SaveToVaultInputSchema>;

export class VaultQuotaExceededError extends Error {
  public readonly status = 413;
  public readonly code = 'VAULT_QUOTA_EXCEEDED';
  public readonly quota: VaultQuotaSummary;
  public readonly incomingBytes: number;

  constructor(message: string, quota: VaultQuotaSummary, incomingBytes: number) {
    super(message);
    this.name = 'VaultQuotaExceededError';
    this.quota = quota;
    this.incomingBytes = incomingBytes;
  }
}

export interface SaveToVaultResult {
  item: KnowledgeVaultItem;
  quota: VaultQuotaSummary;
  deduplicated: boolean;
}

function mapLegacyItemKind(
  itemType: string
): 'discovery_search' | 'prompt' | 'research_note' | 'portfolio_item' {
  if (
    itemType === 'discovery_search' ||
    itemType === 'prompt' ||
    itemType === 'research_note' ||
    itemType === 'portfolio_item'
  ) {
    return itemType;
  }
  if (itemType === 'verdict') return 'discovery_search';
  if (itemType === 'creative_prompt') return 'prompt';
  if (itemType === 'showcase' || itemType === 'roadmap' || itemType === 'career_audit') {
    return 'portfolio_item';
  }
  return 'research_note';
}

export async function saveToVault(
  supabase: SupabaseClient,
  userId: string,
  rawInput: SaveToVaultInput
): Promise<SaveToVaultResult> {
  const input = SaveToVaultInputSchema.parse(rawInput);

  const incomingBytes = computeUtf8ByteSize({
    title: input.title,
    summary: input.summary,
    contentMd: input.contentMd ?? '',
    payload: input.payload,
  });

  const quotaBefore = await getUserVaultQuota(supabase, userId);

  let existingId: string | null = null;
  let existingBytes = 0;

  if (input.dedupeKey) {
    const { data: existing } = await supabase
      .from('knowledge_vault_items')
      .select('id, byte_size')
      .eq('user_id', userId)
      .eq('dedupe_key', input.dedupeKey)
      .maybeSingle();

    if (existing?.id) {
      existingId = String(existing.id);
      existingBytes = typeof existing.byte_size === 'number' ? existing.byte_size : 0;
    }
  }

  const projectedBytes = quotaBefore.usedBytes - existingBytes + incomingBytes;
  const projectedItems = existingId ? quotaBefore.usedItems : quotaBefore.usedItems + 1;

  if (projectedBytes > quotaBefore.limitBytes) {
    throw new VaultQuotaExceededError(
      'Knowledge Vault storage limit exceeded. Delete unused items to free up space.',
      quotaBefore,
      incomingBytes
    );
  }

  if (projectedItems > quotaBefore.limitItems) {
    throw new VaultQuotaExceededError(
      `Knowledge Vault item limit (${quotaBefore.limitItems.toLocaleString()}) reached.`,
      quotaBefore,
      incomingBytes
    );
  }

  const rowData = {
    user_id: userId,
    workspace_id: input.workspaceId ?? null,
    pillar_key: input.pillarKey,
    source_pillar: input.pillarKey,
    item_type: input.itemType,
    item_kind: mapLegacyItemKind(input.itemType),
    title: input.title,
    summary: input.summary || input.title,
    content_md: input.contentMd ?? null,
    payload: input.payload,
    tags: input.tags,
    byte_size: incomingBytes,
    is_pinned: input.isPinned,
    source_url: input.sourceUrl ?? null,
    dedupe_key: input.dedupeKey ?? null,
  };

  let savedItem: KnowledgeVaultItem | null = null;

  if (existingId) {
    const { data, error } = await supabase
      .from('knowledge_vault_items')
      .update(rowData)
      .eq('id', existingId)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Failed to update Knowledge Vault item.');
    }
    savedItem = data as KnowledgeVaultItem;
  } else {
    const { data, error } = await supabase
      .from('knowledge_vault_items')
      .insert(rowData)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Failed to save to Knowledge Vault.');
    }
    savedItem = data as KnowledgeVaultItem;
  }

  const quotaAfter = await getUserVaultQuota(supabase, userId);

  return {
    item: savedItem,
    quota: quotaAfter,
    deduplicated: Boolean(existingId),
  };
}
