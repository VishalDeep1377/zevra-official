'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { FinalDiscoveryReport } from '@/features/discovery/agents/types';
import type { KnowledgeVaultItem } from '../types';
import '../vault.css';

interface VaultWorkspaceProps {
  initialItems: KnowledgeVaultItem[];
  initialPillarFilter?: string;
}

function isDiscoveryReport(payload: unknown): payload is FinalDiscoveryReport {
  return Boolean(
    payload &&
      typeof payload === 'object' &&
      'recommendedOptions' in payload &&
      Array.isArray((payload as FinalDiscoveryReport).recommendedOptions)
  );
}

export default function VaultWorkspace({
  initialItems,
  initialPillarFilter,
}: VaultWorkspaceProps) {
  const [items, setItems] = useState<KnowledgeVaultItem[]>(initialItems);
  const [activeFilter, setActiveFilter] = useState<string>(
    initialPillarFilter === 'discovery' ? 'discovery' : 'all'
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const localRaw = window.localStorage.getItem('zevra:vault:discovery');
      if (!localRaw) return;
      const localParsed = JSON.parse(localRaw) as KnowledgeVaultItem[];
      if (!Array.isArray(localParsed) || localParsed.length === 0) return;

      setItems((prev) => {
        const existingKeys = new Set(prev.map((i) => `${i.title}::${i.created_at}`));
        const merged = [...prev];
        for (const item of localParsed) {
          if (!existingKeys.has(`${item.title}::${item.created_at}`)) {
            merged.push(item);
          }
        }
        return merged.sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });
    } catch {
      // Ignore localStorage parse errors
    }
  }, []);

  const filteredItems = useMemo(() => {
    if (activeFilter === 'all') return items;
    if (activeFilter === 'discovery') {
      return items.filter((i) => i.source_pillar === 'discovery');
    }
    return items.filter((i) => i.item_kind === activeFilter);
  }, [items, activeFilter]);

  const discoveryCount = useMemo(
    () => items.filter((i) => i.source_pillar === 'discovery').length,
    [items]
  );

  async function handleDelete(item: KnowledgeVaultItem) {
    setItems((prev) => prev.filter((x) => x.id !== item.id));

    if (item.id.startsWith('local-')) {
      try {
        const localRaw = window.localStorage.getItem('zevra:vault:discovery');
        if (localRaw) {
          const parsed = JSON.parse(localRaw) as KnowledgeVaultItem[];
          window.localStorage.setItem(
            'zevra:vault:discovery',
            JSON.stringify(parsed.filter((x) => x.id !== item.id))
          );
        }
      } catch {
        // Ignore storage error
      }
      return;
    }

    try {
      await fetch(`/api/vault/items?id=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
    } catch {
      // Non-fatal
    }
  }

  return (
    <div className="zd-vault-shell">
      <section className="zd-hero-banner zd-glass">
        <div>
          <p className="zd-eyebrow">MY ZEVRA · Storage</p>
          <h1 className="zd-page-title">Knowledge Vault</h1>
          <p className="zd-page-sub">
            Centralized personal repository for saved Discovery searches, prompts, research
            notes, and creative assets shared across all 8 ZEVRA pillars.
          </p>
        </div>
        <span className="zd-pill zd-pill--gold">
          {items.length} Saved Item{items.length === 1 ? '' : 's'}
        </span>
      </section>

      <div className="zd-grid-3">
        <article className="zd-card zd-glass">
          <span className="zd-card__num">01</span>
          <h2 className="zd-card__title">Saved Prompts &amp; Contexts</h2>
          <p className="zd-card__desc">
            Reusable system prompts and project context bundles for Intelligence &amp; Automation.
          </p>
          <span className="zd-status">Ready for Integration</span>
        </article>
        <article className="zd-card zd-glass">
          <span className="zd-card__num">02</span>
          <h2 className="zd-card__title">Discovery Searches</h2>
          <p className="zd-card__desc">
            Full 7-agent verified tool verdicts, 2-step free workflows, and pricing limit audits
            saved from Pillar 02 Discovery.
          </p>
          <span className="zd-status" style={{ color: '#7dd3fc' }}>
            Active ({discoveryCount})
          </span>
        </article>
        <article className="zd-card zd-glass">
          <span className="zd-card__num">03</span>
          <h2 className="zd-card__title">Member Portfolio</h2>
          <p className="zd-card__desc">
            Shipped hackathon builds, badges, and certificates curated for Community showcases.
          </p>
          <span className="zd-status">Planned</span>
        </article>
      </div>

      {/* Filter Bar */}
      <section className="zd-vault-filter-bar zd-glass" aria-label="Knowledge Vault Filters">
        <div className="zd-vault-pills">
          {(
            [
              ['all', `All (${items.length})`],
              ['discovery', `Discovery (${discoveryCount})`],
              ['prompt', 'Prompts'],
              ['research_note', 'Research'],
              ['portfolio_item', 'Portfolio'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`zd-vault-pill ${activeFilter === key ? 'is-active' : ''}`}
              onClick={() => setActiveFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <Link href="/dashboard/discovery" className="zd-vault-btn">
          <Compass size={14} color="#38bdf8" />
          <span>New Discovery Search</span>
        </Link>
      </section>

      {/* Saved Items List */}
      <section className="zd-vault-list" aria-label="Saved Knowledge Vault Items">
        {filteredItems.length === 0 ? (
          <div className="zd-vault-item zd-glass">
            <p style={{ fontSize: '0.9rem', color: 'rgba(226,232,240,0.78)' }}>
              No saved items in this category yet. Run a search in{' '}
              <Link href="/dashboard/discovery" style={{ color: '#7dd3fc' }}>
                Pillar 02 · Discovery
              </Link>{' '}
              and click <strong>Save Search to Knowledge Vault</strong>.
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const isExpanded = expandedId === item.id;
            const discoveryReport = isDiscoveryReport(item.payload) ? item.payload : null;

            return (
              <article key={item.id} className="zd-vault-item zd-glass">
                <div className="zd-vault-item-head">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span className="zd-vault-badge">{item.source_pillar}</span>
                      <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                        {new Date(item.created_at).toLocaleString()}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc' }}>
                      {item.title}
                    </h3>
                  </div>

                  <div className="zd-vault-actions">
                    {discoveryReport && (
                      <Link
                        href={`/dashboard/discovery?q=${encodeURIComponent(item.title)}`}
                        className="zd-vault-btn"
                      >
                        <RotateCcw size={13} />
                        <span>Re-run</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      className="zd-vault-btn"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    >
                      <span>{isExpanded ? 'Hide Report' : 'Inspect Saved Audit'}</span>
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <button
                      type="button"
                      className="zd-vault-btn zd-vault-btn--danger"
                      onClick={() => void handleDelete(item)}
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <p style={{ fontSize: '0.86rem', color: 'rgba(226,232,240,0.86)' }}>
                  {item.summary}
                </p>

                {item.tags.length > 0 && (
                  <div className="zd-vault-pills">
                    {item.tags.map((tag) => (
                      <span key={tag} className="zd-vault-pill" style={{ cursor: 'default' }}>
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {isExpanded && discoveryReport && (
                  <div className="zd-vault-detail">
                    {discoveryReport.recommendedWorkflow && (
                      <div>
                        <strong style={{ color: '#7dd3fc' }}>
                          {discoveryReport.recommendedWorkflow.title}
                        </strong>
                        <p style={{ marginTop: 4, color: '#cbd5e1' }}>
                          {discoveryReport.recommendedWorkflow.description}
                        </p>
                      </div>
                    )}

                    <div>
                      <strong style={{ color: '#6ee7b7' }}>Verified Recommendations:</strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                        {discoveryReport.recommendedOptions.map((opt) => (
                          <a
                            key={opt.slug}
                            href={opt.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="zd-vault-btn"
                          >
                            <span>{opt.name}</span>
                            <ExternalLink size={12} />
                          </a>
                        ))}
                      </div>
                    </div>

                    {discoveryReport.rejectedAsNotFree.length > 0 && (
                      <div style={{ color: '#fca5a5' }}>
                        <strong>Excluded Trials/Paid:</strong>{' '}
                        {discoveryReport.rejectedAsNotFree.map((r) => r.name).join(', ')}
                      </div>
                    )}

                    <div style={{ color: '#fde68a' }}>
                      <strong>Honest Note:</strong> {discoveryReport.overallHonestyNote}
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
