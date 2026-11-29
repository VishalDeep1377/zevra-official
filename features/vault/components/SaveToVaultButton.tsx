'use client';

import Link from 'next/link';
import { Archive, CheckCircle2, Loader2, Star } from 'lucide-react';
import type { VaultSaveStatus } from '../hooks/useSaveToVault';

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface SaveToVaultButtonProps {
  status: VaultSaveStatus;
  pillarKey: string;
  /** 'primary' = warm gold gradient CTA; 'subtle' = translucent glass pill */
  variant?: 'primary' | 'subtle';
  label?: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function SaveToVaultButton({
  status,
  pillarKey,
  variant = 'subtle',
  label = 'Save to Vault',
  onClick,
  disabled = false,
  className = '',
}: SaveToVaultButtonProps) {
  const isSaving = status === 'saving';
  const isSaved = status === 'saved';
  const isQuotaExceeded = status === 'quota_exceeded';
  const isDisabled = disabled || isSaving;

  if (isQuotaExceeded) {
    return (
      <Link
        href="/dashboard/vault"
        className={`zd-vault-btn zd-vault-btn--sm ${className}`}
        style={{
          borderColor: 'rgba(239,68,68,0.4)',
          color: '#fca5a5',
          fontSize: '0.74rem',
        }}
        title="Vault is full — click to manage"
      >
        <Archive size={12} />
        Vault Full · Manage
      </Link>
    );
  }

  if (variant === 'primary') {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={isDisabled}
        className={`zd-vault-btn zd-vault-btn--sm zd-vault-btn--primary ${className}`}
        style={{ opacity: isDisabled ? 0.65 : 1 }}
        title={isSaved ? `Saved to ${pillarKey} Vault` : label}
      >
        {isSaving ? (
          <><Loader2 size={12} className="zd-spin" /> Saving…</>
        ) : isSaved ? (
          <><CheckCircle2 size={12} /> Saved ✓</>
        ) : (
          <><Star size={12} /> {label}</>
        )}
      </button>
    );
  }

  // Subtle variant — translucent glass pill
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      className={`zd-vault-btn zd-vault-btn--sm ${className}`}
      style={{
        opacity: isDisabled ? 0.6 : 1,
        borderColor: isSaved ? 'rgba(251,191,36,0.5)' : undefined,
        color: isSaved ? '#fde68a' : undefined,
      }}
      title={isSaved ? `Saved to ${pillarKey} Vault` : label}
    >
      {isSaving ? (
        <><Loader2 size={12} className="zd-spin" /> Saving…</>
      ) : isSaved ? (
        <><CheckCircle2 size={12} /> Saved ✓</>
      ) : (
        <><Archive size={12} /> {label}</>
      )}
    </button>
  );
}
