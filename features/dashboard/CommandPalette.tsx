'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, Globe, Search, Sparkles, X } from 'lucide-react';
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
      { label: 'Builder Profile', sub: 'Member ID Card & 8-Pillar Proof of Work', href: '/dashboard/profile' },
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

  const trimmed = query.trim();

  const openWebSearch = (engine: 'google' | 'perplexity') => {
    if (!trimmed) return;
    const url =
      engine === 'google'
        ? `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`
        : `https://www.perplexity.ai/search?q=${encodeURIComponent(trimmed)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    onClose();
    setQuery('');
  };

  return (
    <div
      className="zd-cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Web and ZEVRA Search"
      onClick={onClose}
    >
      <div className="zd-cmd-modal zd-glass" onClick={(e) => e.stopPropagation()}>
        <div className="zd-cmd-input-row">
          <Search size={16} color="#8a95ad" />
          <input
            type="text"
            autoFocus
            className="zd-cmd-input"
            placeholder="Search anything on the web or jump to a pillar..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && trimmed) {
                e.preventDefault();
                openWebSearch('google');
              }
            }}
          />
          <button
            type="button"
            className="zd-icon-btn"
            aria-label="Close search"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>
        <div className="zd-cmd-list">
          {trimmed && (
            <>
              <button
                type="button"
                className="zd-cmd-item"
                onClick={() => openWebSearch('google')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Globe size={15} color="#f3d69b" />
                  <span>Search Web for &ldquo;{trimmed}&rdquo;</span>
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: '0.75rem',
                    color: '#f3d69b',
                  }}
                >
                  Google · Enter <ExternalLink size={12} />
                </span>
              </button>
              <button
                type="button"
                className="zd-cmd-item"
                onClick={() => openWebSearch('perplexity')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={15} color="#93c5fd" />
                  <span>AI Web Research for &ldquo;{trimmed}&rdquo;</span>
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: '0.75rem',
                    color: '#93c5fd',
                  }}
                >
                  Perplexity <ExternalLink size={12} />
                </span>
              </button>
            </>
          )}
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
        </div>
      </div>
    </div>
  );
}
