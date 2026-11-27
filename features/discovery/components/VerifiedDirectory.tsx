'use client';

import { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Search } from 'lucide-react';
import type { DiscoveryCatalogItem, PricingTier } from '../types';

function tierLabel(tier: PricingTier): string {
  switch (tier) {
    case 'truly_free':
      return 'TRULY FREE';
    case 'open_source':
      return 'OPEN SOURCE';
    case 'freemium':
      return 'FREEMIUM';
    case 'free_trial_only':
      return 'TRIAL ONLY';
    case 'paid_only':
      return 'PAID ONLY';
  }
}

interface VerifiedDirectoryProps {
  items: DiscoveryCatalogItem[];
  bookmarkedSlugs: Set<string>;
  onToggleBookmark: (slug: string) => void;
}

export default function VerifiedDirectory({
  items,
  bookmarkedSlugs,
  onToggleBookmark,
}: VerifiedDirectoryProps) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<PricingTier | 'all' | 'saved'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'tool' | 'model'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.item_type !== typeFilter) return false;
      if (tierFilter === 'saved' && !bookmarkedSlugs.has(item.slug)) return false;
      if (tierFilter !== 'all' && tierFilter !== 'saved' && item.pricing_tier !== tierFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.vendor} ${item.category} ${item.tagline}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, tierFilter, typeFilter, bookmarkedSlugs]);

  return (
    <div className="zd-disc-verdict">
      <section className="zd-disc-command zd-glass" aria-label="Directory Filters">
        <div className="zd-disc-prompt-row">
          <div style={{ position: 'relative', flex: '1 1 auto', display: 'flex' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
              }}
            />
            <input
              type="search"
              className="zd-disc-input"
              style={{ paddingLeft: 38 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search verified AI tools, open-weight models, or categories..."
            />
          </div>
        </div>

        <div className="zd-disc-controls-row">
          <div className="zd-disc-pill-group">
            {(['all', 'tool', 'model'] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`zd-disc-filter-pill ${typeFilter === t ? 'is-active' : ''}`}
                onClick={() => setTypeFilter(t)}
              >
                {t === 'all' ? 'All Types' : t === 'tool' ? 'Tools' : 'Models'}
              </button>
            ))}
          </div>

          <div className="zd-disc-pill-group">
            {(
              [
                ['all', 'All Tiers'],
                ['truly_free', 'Truly Free'],
                ['open_source', 'Open Source'],
                ['freemium', 'Freemium'],
                ['free_trial_only', 'Trial Only'],
                ['saved', `Saved (${bookmarkedSlugs.size})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`zd-disc-filter-pill ${tierFilter === key ? 'is-active' : ''}`}
                onClick={() => setTierFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="zd-disc-cards-grid">
        {filtered.map((item) => {
          const isSaved = bookmarkedSlugs.has(item.slug);
          return (
            <article key={item.slug} className="zd-disc-card zd-glass">
              <div className="zd-disc-card-head">
                <div>
                  <h3 className="zd-disc-card-title">{item.name}</h3>
                  <div className="zd-disc-card-vendor">
                    {item.vendor} · {item.category}
                  </div>
                </div>
                <span className={`zd-disc-tier-badge zd-disc-tier--${item.pricing_tier}`}>
                  {tierLabel(item.pricing_tier)}
                </span>
              </div>

              <p className="zd-disc-card-body">{item.tagline}</p>

              <div style={{ fontSize: '0.76rem', color: '#94a3b8', lineHeight: 1.4 }}>
                <strong style={{ color: '#e2e8f0' }}>Limits:</strong>{' '}
                {item.free_plan_limits.summary}
              </div>

              <div className="zd-disc-card-actions">
                <a
                  href={item.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="zd-disc-link-btn zd-disc-link-btn--primary"
                >
                  <span>Official</span>
                  <ExternalLink size={12} />
                </a>
                {item.pricing_url && (
                  <a
                    href={item.pricing_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="zd-disc-link-btn"
                  >
                    <span>Pricing</span>
                    <ExternalLink size={12} />
                  </a>
                )}
                <button
                  type="button"
                  className={`zd-disc-bookmark-btn ${isSaved ? 'is-saved' : ''}`}
                  onClick={() => onToggleBookmark(item.slug)}
                >
                  <Bookmark size={13} fill={isSaved ? 'currentColor' : 'none'} />
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
