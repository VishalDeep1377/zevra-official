import type { FinalDiscoveryReport } from '@/features/discovery/agents/types';
import type { PillarKey } from '@/lib/pillars/registry';

export type VaultItemKind =
  | 'discovery_search'
  | 'prompt'
  | 'research_note'
  | 'portfolio_item';

export interface KnowledgeVaultItem {
  id: string;
  user_id?: string;
  workspace_id?: string | null;
  source_pillar: PillarKey;
  item_kind: VaultItemKind;
  title: string;
  summary: string;
  tags: string[];
  payload: FinalDiscoveryReport | Record<string, unknown>;
  created_at: string;
}
