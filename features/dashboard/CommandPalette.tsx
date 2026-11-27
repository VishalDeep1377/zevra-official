'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { PILLARS } from '@/lib/pillars/registry';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const all = [
      { label: 'MY ZEVRA Hub', sub: 'Active Journey & Intelligence Core', href: '/dashboard' },
      ...PILLARS.map((p) => ({
        label: `${p.number} · ${p.name}`,
        sub: p.subtitle,
        href: p.route,
      })),
      { label: 'Knowledge Vault', sub: 'Saved work & files', href: '/dashboard/vault' },
      { label: 'Settings', sub: 'Profile & security', href: '/dashboard/settings' },
    ];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="zd-cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Global Pillar Switcher"
      onClick={onClose}
    >
      <div className="zd-cmd-modal zd-glass" onClick={(e) => e.stopPropagation()}>
        <div className="zd-cmd-input-row">
          <Search size={16} color="#8a95ad" />
          <input
            type="text"
            autoFocus
            className="zd-cmd-input"
            placeholder="Ask ZEVRA or jump to any pillar..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            className="zd-icon-btn"
            aria-label="Close switcher"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>
        <div className="zd-cmd-list">
          {items.map((item) => (
            <button
              key={item.href}
              type="button"
              className="zd-cmd-item"
              onClick={() => {
                onClose();
                setQuery('');
                router.push(item.href);
              }}
            >
              <span>{item.label}</span>
              <span style={{ fontSize: '0.76rem', color: '#8a95ad' }}>{item.sub}</span>
            </button>
          ))}
          {items.length === 0 && (
            <p style={{ padding: '16px', fontSize: '0.85rem', color: '#8a95ad' }}>
              No matching pillars found.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
