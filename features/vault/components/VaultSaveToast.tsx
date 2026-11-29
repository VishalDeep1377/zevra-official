'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FolderLock, X } from 'lucide-react';
import { PILLARS } from '@/lib/pillars/registry';

interface ToastPayload {
  pillarKey: string;
  title: string;
  itemId: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// VaultSaveToast — mounts once at shell level, listens for `zevra:vault-saved`
// ─────────────────────────────────────────────────────────────────────────────

export default function VaultSaveToast() {
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [visible, setVisible] = useState(false);
  const timerRef = { current: null as ReturnType<typeof setTimeout> | null };

  useEffect(() => {
    function handleVaultSaved(e: Event) {
      const detail = (e as CustomEvent<ToastPayload>).detail;
      if (!detail?.pillarKey) return;

      // Clear any existing timer
      if (timerRef.current) clearTimeout(timerRef.current);

      setToast(detail);
      setVisible(true);

      // Auto-dismiss after 5 s
      timerRef.current = setTimeout(() => {
        setVisible(false);
        setTimeout(() => setToast(null), 300);
      }, 5000);
    }

    window.addEventListener('zevra:vault-saved', handleVaultSaved);
    return () => {
      window.removeEventListener('zevra:vault-saved', handleVaultSaved);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!toast) return null;

  const pillar = PILLARS.find((p) => p.key === toast.pillarKey);
  const pillarAccent = pillar?.accent ?? '#f59e0b';
  const pillarName = pillar?.name ?? toast.pillarKey;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 200,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 16px',
        borderRadius: 14,
        background: 'rgba(10, 14, 26, 0.92)',
        backdropFilter: 'blur(20px) saturate(160%)',
        WebkitBackdropFilter: 'blur(20px) saturate(160%)',
        border: `1px solid rgba(251, 191, 36, 0.3)`,
        boxShadow: '0 4px 24px rgba(0,0,0,0.5), inset 0 1px 0 rgba(251,191,36,0.1)',
        maxWidth: 360,
        minWidth: 260,
        transform: visible ? 'translateY(0)' : 'translateY(16px)',
        opacity: visible ? 1 : 0,
        transition: 'transform 0.22s cubic-bezier(0.16,1,0.3,1), opacity 0.22s ease',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      <span style={{ display: 'grid', placeItems: 'center', color: '#fbbf24', flexShrink: 0 }}>
        <FolderLock size={16} />
      </span>

      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f1f5f9', margin: 0, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {toast.title}
        </p>
        <p style={{ fontSize: '0.68rem', color: 'rgba(203,213,225,0.7)', margin: '2px 0 0', lineHeight: 1.3 }}>
          Saved to{' '}
          <span style={{ color: pillarAccent, fontWeight: 650 }}>{pillarName} Vault</span>
        </p>
      </div>

      <Link
        href={`/dashboard/vault/${toast.pillarKey}`}
        style={{
          fontSize: '0.7rem',
          fontWeight: 700,
          color: '#fde68a',
          textDecoration: 'none',
          whiteSpace: 'nowrap',
          padding: '4px 8px',
          borderRadius: 7,
          border: '1px solid rgba(251,191,36,0.3)',
          background: 'rgba(245,158,11,0.1)',
          flexShrink: 0,
        }}
      >
        View →
      </Link>

      <button
        type="button"
        onClick={() => { setVisible(false); setTimeout(() => setToast(null), 300); }}
        style={{
          display: 'grid',
          placeItems: 'center',
          width: 22,
          height: 22,
          borderRadius: 6,
          border: 'none',
          background: 'transparent',
          color: 'rgba(203,213,225,0.5)',
          cursor: 'pointer',
          flexShrink: 0,
        }}
        aria-label="Dismiss notification"
      >
        <X size={12} />
      </button>
    </div>
  );
}
