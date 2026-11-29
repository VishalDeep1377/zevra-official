import type { FinalDiscoveryReport } from '@/features/discovery/agents/types';
import type { PillarKey } from '@/lib/pillars/registry';

export type VaultItemKind =
  | 'discovery_search'
  | 'prompt'
  | 'research_note'
  | 'portfolio_item'
  | 'note'
  | 'thread'
  | 'verdict'
  | 'roadmap'
  | 'code'
  | 'creative_prompt'
  | 'research_brief'
  | 'workflow'
  | 'career_audit'
  | 'scorecard'
  | 'showcase';

export type VaultSortOrder = 'newest' | 'oldest' | 'largest';

export interface KnowledgeVaultItem {
  id: string;
  user_id?: string;
  workspace_id?: string | null;
  pillar_key?: PillarKey;
  source_pillar: PillarKey;
  item_type?: string;
  item_kind: VaultItemKind;
  title: string;
  summary: string;
  content_md?: string | null;
  tags: string[];
  payload: FinalDiscoveryReport | Record<string, unknown>;
  byte_size?: number;
  is_pinned?: boolean;
  source_url?: string | null;
  dedupe_key?: string | null;
  created_at: string;
  updated_at?: string;
}
