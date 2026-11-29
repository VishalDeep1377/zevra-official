'use client';

import { useCallback, useState } from 'react';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type VaultSaveStatus = 'idle' | 'saving' | 'saved' | 'quota_exceeded' | 'error';

export interface SaveToVaultInput {
  pillarKey: 'intelligence' | 'discovery' | 'learning' | 'development' | 'creativity' | 'research' | 'automation' | 'community';
  itemType: string;
  title: string;
  summary?: string;
  contentMd?: string | null;
  payload?: Record<string, unknown>;
  tags?: string[];
  sourceUrl?: string | null;
  dedupeKey?: string | null;
  isPinned?: boolean;
}

export interface SavedVaultItem {
  id: string;
  title: string;
  pillar_key: string;
}

export interface VaultQuotaInfo {
  usedBytes: number;
  limitBytes: number;
  usedItems: number;
  limitItems: number;
  percentUsed: number;
}

export interface UseSaveToVaultReturn {
  status: VaultSaveStatus;
  savedItem: SavedVaultItem | null;
  quotaError: VaultQuotaInfo | null;
  errorMessage: string | null;
  saveItem: (input: SaveToVaultInput) => Promise<void>;
  reset: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────────────────────────────────────

export function useSaveToVault(): UseSaveToVaultReturn {
  const [status, setStatus] = useState<VaultSaveStatus>('idle');
  const [savedItem, setSavedItem] = useState<SavedVaultItem | null>(null);
  const [quotaError, setQuotaError] = useState<VaultQuotaInfo | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const saveItem = useCallback(async (input: SaveToVaultInput) => {
    setStatus('saving');
    setSavedItem(null);
    setQuotaError(null);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/vault/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pillarKey: input.pillarKey,
          itemType: input.itemType,
          title: input.title,
          summary: input.summary ?? '',
          contentMd: input.contentMd ?? null,
          payload: input.payload ?? {},
          tags: input.tags ?? [],
          sourceUrl: input.sourceUrl ?? null,
          dedupeKey: input.dedupeKey ?? null,
          isPinned: input.isPinned ?? false,
        }),
      });

      if (res.status === 413) {
        const data = await res.json() as { error?: string; quota?: VaultQuotaInfo };
        setStatus('quota_exceeded');
        setQuotaError(data.quota ?? null);
        return;
      }

      if (!res.ok) {
        const data = await res.json() as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }

      const data = await res.json() as { item: SavedVaultItem };
      const item = data.item;
      setSavedItem(item);
      setStatus('saved');

      // Dispatch lightweight browser event for global toast
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('zevra:vault-saved', {
            detail: {
              pillarKey: input.pillarKey,
              title: input.title,
              itemId: item.id,
            },
          })
        );
      }

      // Auto-reset to idle after 4 s
      setTimeout(() => {
        setStatus((s) => (s === 'saved' ? 'idle' : s));
      }, 4000);
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save to Vault.');
    }
  }, []);

  const reset = useCallback(() => {
    setStatus('idle');
    setSavedItem(null);
    setQuotaError(null);
    setErrorMessage(null);
  }, []);

  return { status, savedItem, quotaError, errorMessage, saveItem, reset };
}
