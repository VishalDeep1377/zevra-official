'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  Archive,
  ClipboardCopy,
  Download,
  ExternalLink,
  FolderLock,
  MoreHorizontal,
  PencilLine,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PillarIcon } from '@/features/dashboard/PillarIcon';
import type { PillarKey } from '@/lib/pillars/registry';
import { PILLARS } from '@/lib/pillars/registry';
import type { KnowledgeVaultItem, VaultSortOrder } from '../types';
import type { VaultQuotaSummary } from '@/lib/vault/quota';
import '../vault.css';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function getPillarAccent(key: string): string {
  return PILLARS.find((p) => p.key === key)?.accent ?? '#f59e0b';
}

function getPillarNumber(key: string): string {
  return PILLARS.find((p) => p.key === key)?.number ?? '—';
}

function formatItemType(itemType: string): string {
  return itemType
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface VaultWorkspaceProps {
  initialItems: KnowledgeVaultItem[];
  initialQuota: VaultQuotaSummary | null;
  section: 'all' | PillarKey;
  migrated: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// New Note Modal
// ─────────────────────────────────────────────────────────────────────────────

interface NewNoteModalProps {
  currentSection: 'all' | PillarKey;
  onClose: () => void;
  onSaved: (item: KnowledgeVaultItem) => void;
}

function NewNoteModal({ currentSection, onClose, onSaved }: NewNoteModalProps) {
  const [mounted, setMounted] = useState(false);
  const [title, setTitle] = useState('');
  const [pillarKey, setPillarKey] = useState<PillarKey>(
    currentSection === 'all' ? 'intelligence' : currentSection
  );
  const [contentMd, setContentMd] = useState('');
  const [tags, setTags] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setMounted(true); }, []);

  async function handleSave() {
    if (!title.trim()) { setError('Title is required.'); return; }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/vault/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          pillarKey,
          itemType: 'note',
          contentMd: contentMd.trim(),
          tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
          payload: {},
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`);
      }
      const data = await res.json() as { item: KnowledgeVaultItem };
      onSaved(data.item);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div className="zd-vault-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="zd-vault-modal zd-vault-card">
        <div className="zd-vault-modal__header">
          <span className="zd-vault-modal__title">
            <PencilLine size={15} style={{ display: 'inline', marginRight: 7, color: '#fbbf24' }} />
            New Note
          </span>
          <button type="button" className="zd-vault-drawer__close" onClick={onClose}>×</button>
        </div>

        <div className="zd-vault-modal__body">
          {error && (
            <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '8px 12px', fontSize: '0.8rem', color: '#fca5a5' }}>
              {error}
            </div>
          )}
          <div className="zd-vault-field">
            <label>Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Research note on RAG pipelines"
              autoFocus
            />
          </div>
          <div className="zd-vault-field">
            <label>Pillar</label>
            <select value={pillarKey} onChange={(e) => setPillarKey(e.target.value as PillarKey)}>
              {PILLARS.map((p) => (
                <option key={p.key} value={p.key}>{p.number} {p.name}</option>
              ))}
            </select>
          </div>
          <div className="zd-vault-field">
            <label>Content (Markdown)</label>
            <textarea
              value={contentMd}
              onChange={(e) => setContentMd(e.target.value)}
              placeholder="Write your note in Markdown..."
              rows={5}
            />
          </div>
          <div className="zd-vault-field">
            <label>Tags (comma-separated)</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. rag, llm, notes"
            />
          </div>
        </div>

        <div className="zd-vault-modal__footer">
          <button type="button" className="zd-vault-btn" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="zd-vault-btn zd-vault-btn--primary" onClick={handleSave} disabled={saving || !title.trim()}>
            {saving ? 'Saving…' : 'Save Note'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Inspector Drawer
// ─────────────────────────────────────────────────────────────────────────────

interface InspectorDrawerProps {
  item: KnowledgeVaultItem;
  onClose: () => void;
  onPin: (item: KnowledgeVaultItem) => void;
  onDelete: (item: KnowledgeVaultItem) => void;
}

function InspectorDrawer({ item, onClose, onPin, onDelete }: InspectorDrawerProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  function copyContent() {
    const text = item.content_md ?? JSON.stringify(item.payload, null, 2) ?? item.title;
    void navigator.clipboard.writeText(text);
  }

  function downloadMd() {
    const content = item.content_md ?? `# ${item.title}\n\n${item.summary ?? ''}`;
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.title.replace(/[^a-zA-Z0-9]/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadJson() {
    const blob = new Blob([JSON.stringify(item.payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.title.replace(/[^a-zA-Z0-9]/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!mounted) return null;

  const pillarAccent = getPillarAccent(item.pillar_key ?? item.source_pillar ?? '');
  const pillarNum = getPillarNumber(item.pillar_key ?? item.source_pillar ?? '');
  const hasPayload = item.payload && Object.keys(item.payload).length > 0;
  const pillarRoute = PILLARS.find((p) => p.key === (item.pillar_key ?? item.source_pillar))?.route;

  return createPortal(
    <>
      <div className="zd-vault-drawer-backdrop" onClick={onClose} />
      <aside className="zd-vault-drawer" role="complementary" aria-label="Item Inspector">
        <div className="zd-vault-drawer__header">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
              <span
                className="zd-vault-badge"
                style={{
                  borderColor: pillarAccent,
                  color: pillarAccent,
                  background: `${pillarAccent}22`,
                }}
              >
                {pillarNum} · {item.pillar_key ?? item.source_pillar ?? 'Vault'}
              </span>
              {item.item_type && (
                <span className="zd-vault-badge" style={{ opacity: 0.78 }}>{formatItemType(item.item_type)}</span>
              )}
              {item.byte_size != null && item.byte_size > 0 && (
                <span className="zd-vault-size-badge">{formatBytes(item.byte_size)}</span>
              )}
            </div>
            <p className="zd-vault-drawer__title">{item.title}</p>
            <p style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.65)', marginTop: 3 }}>
              Saved {formatDate(item.created_at)}
            </p>
          </div>
          <button type="button" className="zd-vault-drawer__close" onClick={onClose}>×</button>
        </div>

        <div className="zd-vault-drawer__body">
          {item.summary && (
            <div>
              <p className="zd-vault-drawer__section-label">Summary</p>
              <p style={{ fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.6 }}>{item.summary}</p>
            </div>
          )}

          {item.content_md && (
            <div>
              <p className="zd-vault-drawer__section-label">Content</p>
              <div className="zd-vault-drawer__content-box">{item.content_md}</div>
            </div>
          )}

          {hasPayload && (
            <div>
              <p className="zd-vault-drawer__section-label">Payload / Structured Data</p>
              <div className="zd-vault-drawer__content-box">
                {JSON.stringify(item.payload, null, 2)}
              </div>
            </div>
          )}

          {item.tags && item.tags.length > 0 && (
            <div>
              <p className="zd-vault-drawer__section-label">Tags</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {item.tags.map((tag) => (
                  <span key={tag} className="zd-vault-pill" style={{ cursor: 'default' }}>#{tag}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="zd-vault-drawer__footer">
          <button type="button" className="zd-vault-btn zd-vault-btn--sm" onClick={copyContent} title="Copy content">
            <ClipboardCopy size={13} /> Copy
          </button>
          <button type="button" className="zd-vault-btn zd-vault-btn--sm" onClick={downloadMd} title="Download as .md">
            <Download size={13} /> .md
          </button>
          {hasPayload && (
            <button type="button" className="zd-vault-btn zd-vault-btn--sm" onClick={downloadJson} title="Download as .json">
              <Download size={13} /> .json
            </button>
          )}
          {(item.source_url ?? pillarRoute) && (
            <Link
              href={item.source_url ?? pillarRoute ?? '#'}
              target={item.source_url ? '_blank' : undefined}
              rel={item.source_url ? 'noopener noreferrer' : undefined}
              className="zd-vault-btn zd-vault-btn--sm"
              title="Open original pillar"
            >
              <ExternalLink size={13} /> Open Pillar
            </Link>
          )}
          <button
            type="button"
            className={`zd-vault-pin-btn${item.is_pinned ? ' is-pinned' : ''}`}
            onClick={() => onPin(item)}
            title={item.is_pinned ? 'Unpin' : 'Pin'}
            style={{ width: 'auto', padding: '5px 10px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.75rem' }}
          >
            {item.is_pinned ? <PinOff size={13} /> : <Pin size={13} />}
            {item.is_pinned ? 'Unpin' : 'Pin'}
          </button>
          <button
            type="button"
            className="zd-vault-btn zd-vault-btn--sm zd-vault-btn--danger"
            onClick={() => { onDelete(item); onClose(); }}
            title="Delete item"
          >
            <Trash2 size={13} /> Delete
          </button>
        </div>
      </aside>
    </>,
    document.body
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main VaultWorkspace
// ─────────────────────────────────────────────────────────────────────────────

export default function VaultWorkspace({
  initialItems,
  initialQuota,
  section,
}: VaultWorkspaceProps) {
  const [items, setItems] = useState<KnowledgeVaultItem[]>(initialItems);
  const [quota, setQuota] = useState<VaultQuotaSummary | null>(initialQuota);
  const [q, setQ] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [sort, setSort] = useState<VaultSortOrder>('newest');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [inspecting, setInspecting] = useState<KnowledgeVaultItem | null>(null);
  const [showNewNote, setShowNewNote] = useState(false);
  const [newNotePillar, setNewNotePillar] = useState<PillarKey | undefined>(undefined);
  const searchRef = useRef<HTMLInputElement>(null);

  // ── Filter & sort items client-side ─────────────────────────────────────
  const filtered = useMemo(() => {
    let list = items;
    if (pinnedOnly) list = list.filter((i) => i.is_pinned);
    if (q.trim()) {
      const lq = q.trim().toLowerCase();
      list = list.filter((i) =>
        i.title?.toLowerCase().includes(lq) ||
        i.summary?.toLowerCase().includes(lq) ||
        i.content_md?.toLowerCase().includes(lq) ||
        (Array.isArray(i.tags) && i.tags.some((t) => t.toLowerCase().includes(lq)))
      );
    }
    const sorted = [...list];
    if (sort === 'oldest') {
      sorted.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    } else if (sort === 'largest') {
      sorted.sort((a, b) => (b.byte_size ?? 0) - (a.byte_size ?? 0));
    } else {
      sorted.sort((a, b) => {
        if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) return a.is_pinned ? -1 : 1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    }
    return sorted;
  }, [items, q, pinnedOnly, sort]);

  // ── Quota metrics ───────────────────────────────────────────────────────
  const usedMB = quota ? (quota.usedBytes / (1024 * 1024)).toFixed(2) : '0.00';
  const limitMB = quota ? (quota.limitBytes / (1024 * 1024)).toFixed(0) : '100';
  const percentUsed = quota?.percentUsed ?? 0;

  // ── Bulk delete selection ───────────────────────────────────────────────
  const selectedBytes = useMemo(() => {
    return items.filter((i) => selectedIds.has(i.id)).reduce((s, i) => s + (i.byte_size ?? 0), 0);
  }, [items, selectedIds]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleBulkDelete() {
    const ids = [...selectedIds];
    setItems((prev) => prev.filter((i) => !selectedIds.has(i.id)));
    setSelectedIds(new Set());
    try {
      await fetch('/api/vault/items', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
    } catch { /* non-fatal */ }
  }

  // ── Pin toggle ──────────────────────────────────────────────────────────
  const handlePin = useCallback(async (item: KnowledgeVaultItem) => {
    const newPinned = !item.is_pinned;
    setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, is_pinned: newPinned } : i));
    if (inspecting?.id === item.id) setInspecting((p) => p ? { ...p, is_pinned: newPinned } : p);
    try {
      await fetch('/api/vault/items', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, isPinned: newPinned }),
      });
    } catch { /* non-fatal */ }
  }, [inspecting]);

  // ── Delete single ───────────────────────────────────────────────────────
  const handleDelete = useCallback(async (item: KnowledgeVaultItem) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    if (inspecting?.id === item.id) setInspecting(null);
    try {
      await fetch(`/api/vault/items?id=${encodeURIComponent(item.id)}`, { method: 'DELETE' });
    } catch { /* non-fatal */ }
  }, [inspecting]);

  // ── Render ──────────────────────────────────────────────────────────────
  const currentPillar = section !== 'all' ? PILLARS.find((p) => p.key === section) : null;

  return (
    <div className="zd-vault-shell">

      {/* ── Quota Header Bar ── */}
      <div className="zd-vault-quota-bar zd-vault-card">
        <div className="zd-vault-quota-bar__title">
          <span className="zd-vault-quota-bar__icon"><FolderLock size={18} /></span>
          {currentPillar
            ? <>{currentPillar.number} {currentPillar.name}</>
            : <>Knowledge Vault</>
          }
        </div>

        <div className="zd-vault-quota-bar__meter-wrap">
          <div className="zd-vault-quota-bar__usage">
            <strong>{usedMB} MB</strong> / {limitMB} MB used&nbsp;&nbsp;·&nbsp;&nbsp;
            <strong>{quota?.usedItems ?? items.length}</strong> / {quota?.limitItems ?? 1000} items
          </div>
          <div className="zd-vault-quota-meter" title={`${percentUsed.toFixed(1)}% used`}>
            {PILLARS.map((pillar) => {
              const bytes = quota?.byPillar?.[pillar.key]?.bytes ?? 0;
              const pct = quota?.usedBytes ? (bytes / (quota.limitBytes)) * 100 : 0;
              if (pct <= 0) return null;
              return (
                <div
                  key={pillar.key}
                  className="zd-vault-quota-meter__seg"
                  style={{ width: `${pct}%`, background: pillar.accent, opacity: 0.85 }}
                  title={`${pillar.name}: ${formatBytes(bytes)}`}
                />
              );
            })}
          </div>
        </div>

        <div className="zd-vault-quota-bar__actions">
          <button
            type="button"
            className="zd-vault-btn zd-vault-btn--primary"
            onClick={() => {
              setNewNotePillar(undefined);
              setShowNewNote(true);
            }}
          >
            <Plus size={14} /> New Note
          </button>
        </div>
      </div>

      {/* ── 8-Pillar Grid (All Storage view only) ── */}
      {section === 'all' && (
        <div>
          <div className="zd-vault-section-head" style={{ marginBottom: 12 }}>
            <span className="zd-vault-section-head__label">
              <Archive size={12} style={{ display: 'inline', marginRight: 5 }} />
              Storage by Pillar
            </span>
          </div>
          <div className="zd-vault-pillar-grid">
            {PILLARS.map((pillar) => {
              const pData = quota?.byPillar?.[pillar.key];
              const itemCount = pData?.count ?? 0;
              const usedBytes = pData?.bytes ?? 0;
              const totalUsedBytes = quota?.usedBytes ?? 0;
              const sharePct =
                totalUsedBytes > 0 && usedBytes > 0
                  ? Math.max(2, Math.round((usedBytes / totalUsedBytes) * 100))
                  : 0;

              return (
                <Link
                  key={pillar.key}
                  href={`/dashboard/vault/${pillar.key}`}
                  className="zd-vault-pillar-card zd-vault-card"
                  style={{ '--pcard-accent': pillar.accent } as React.CSSProperties}
                >
                  <div className="zd-vault-pcard__head">
                    <span className="zd-vault-pillar-card__badge">
                      Pillar {pillar.number}
                    </span>
                    <MoreHorizontal
                      size={16}
                      style={{ color: pillar.accent, opacity: 0.72 }}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="zd-vault-pcard__body">
                    <h3 className="zd-vault-pillar-card__name">{pillar.name}</h3>
                    <p className="zd-vault-pillar-card__sub">{pillar.subtitle}</p>

                    <div className="zd-vault-pcard__progress">
                      <span className="zd-vault-pcard__progress-label">Storage Share</span>
                      <div className="zd-vault-pcard__bar-track" aria-hidden="true">
                        <div
                          className="zd-vault-pcard__bar-fill"
                          style={{ width: `${sharePct}%` }}
                        />
                      </div>
                      <span className="zd-vault-pcard__progress-val">{sharePct}%</span>
                    </div>
                  </div>

                  <div className="zd-vault-pcard__footer">
                    <div className="zd-vault-pcard__actions">
                      <span
                        className="zd-vault-pcard__icon-orb"
                        style={{ color: pillar.accent }}
                        aria-hidden="true"
                      >
                        <PillarIcon pillarKey={pillar.key} size={14} />
                      </span>
                      <button
                        type="button"
                        className="zd-vault-pcard__add"
                        aria-label={`New note in ${pillar.name}`}
                        title={`New note in ${pillar.name}`}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setNewNotePillar(pillar.key);
                          setShowNewNote(true);
                        }}
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </div>

                    <span className="zd-vault-pcard__pill">
                      {itemCount} {itemCount === 1 ? 'item' : 'items'} · {formatBytes(usedBytes)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Saved Items Stream ── */}
      <div>
        <div className="zd-vault-section-head" style={{ marginBottom: 10 }}>
          <span className="zd-vault-section-head__label">
            Saved Items
            {filtered.length !== items.length && ` (${filtered.length} of ${items.length})`}
            {filtered.length === items.length && ` (${items.length})`}
          </span>
          {selectedIds.size > 0 && (
            <div className="zd-vault-bulk-bar">
              <span>{selectedIds.size} selected · Reclaim {formatBytes(selectedBytes)}</span>
              <button
                type="button"
                className="zd-vault-btn zd-vault-btn--sm zd-vault-btn--danger"
                onClick={handleBulkDelete}
              >
                <Trash2 size={12} /> Delete Selected
              </button>
              <button type="button" className="zd-vault-btn zd-vault-btn--sm" onClick={() => setSelectedIds(new Set())}>
                <X size={12} />
              </button>
            </div>
          )}
        </div>

        {/* Toolbar */}
        <div className="zd-vault-toolbar zd-vault-bar" style={{ marginBottom: 10 }}>
          <div className="zd-vault-toolbar__search-wrap">
            <Search size={14} className="zd-vault-toolbar__search-icon" />
            <input
              ref={searchRef}
              type="text"
              className="zd-vault-toolbar__search"
              placeholder="Search items…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="zd-vault-toolbar__right">
            <div className="zd-vault-segmented">
              <button
                type="button"
                className={`zd-vault-segmented__btn${!pinnedOnly ? ' is-active' : ''}`}
                onClick={() => setPinnedOnly(false)}
              >All</button>
              <button
                type="button"
                className={`zd-vault-segmented__btn${pinnedOnly ? ' is-active' : ''}`}
                onClick={() => setPinnedOnly(true)}
              >
                <Pin size={11} style={{ display: 'inline', marginRight: 4 }} />Pinned
              </button>
            </div>
            <select
              className="zd-vault-sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as VaultSortOrder)}
              aria-label="Sort saved items"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="largest">Largest</option>
            </select>
          </div>
        </div>

        {/* Item Stream */}
        <div className="zd-vault-stream">
          {filtered.length === 0 ? (
            <div className="zd-vault-empty zd-vault-card">
              <span className="zd-vault-empty__icon">📦</span>
              <p className="zd-vault-empty__title">Nothing saved here yet</p>
              <p className="zd-vault-empty__sub">
                {q ? `No items match "${q}". Try a different search.` : 'Use "+ New Note" or save items from any ZEVRA Pillar.'}
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const accent = getPillarAccent(item.pillar_key ?? item.source_pillar ?? '');
              const num = getPillarNumber(item.pillar_key ?? item.source_pillar ?? '');
              const isSelected = selectedIds.has(item.id);
              return (
                <article
                  key={item.id}
                  className="zd-vault-item zd-vault-card"
                  onClick={() => setInspecting(item)}
                >
                  <div className="zd-vault-item__top">
                    <div className="zd-vault-item__top-left">
                      <input
                        type="checkbox"
                        className="zd-vault-item__check"
                        checked={isSelected}
                        onChange={() => toggleSelect(item.id)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Select ${item.title}`}
                      />
                      <span
                        className="zd-vault-badge"
                        style={{
                          borderColor: accent,
                          color: accent,
                          background: `${accent}22`,
                          fontSize: '0.6rem',
                        }}
                      >
                        {num} · {item.pillar_key ?? item.source_pillar ?? 'vault'}
                      </span>
                      {item.item_type && item.item_type !== 'note' && (
                        <span className="zd-vault-badge" style={{ opacity: 0.72 }}>
                          {formatItemType(item.item_type)}
                        </span>
                      )}
                      {item.byte_size != null && item.byte_size > 0 && (
                        <span className="zd-vault-size-badge">{formatBytes(item.byte_size)}</span>
                      )}
                      <span className="zd-vault-size-badge">{formatDate(item.created_at)}</span>
                    </div>

                    <div className="zd-vault-item__actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`zd-vault-pin-btn${item.is_pinned ? ' is-pinned' : ''}`}
                        onClick={() => handlePin(item)}
                        title={item.is_pinned ? 'Unpin' : 'Pin'}
                        aria-label={item.is_pinned ? 'Unpin item' : 'Pin item'}
                      >
                        {item.is_pinned ? <Pin size={13} /> : <Pin size={13} style={{ opacity: 0.55 }} />}
                      </button>
                      <button
                        type="button"
                        className="zd-vault-btn zd-vault-btn--icon zd-vault-btn--danger"
                        onClick={() => handleDelete(item)}
                        title="Delete"
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="zd-vault-item__body">
                    <p className="zd-vault-item__title">{item.title}</p>
                    {item.summary && (
                      <p className="zd-vault-item__summary">{item.summary}</p>
                    )}
                    {item.tags && item.tags.length > 0 && (
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
                        {item.tags.slice(0, 4).map((tag) => (
                          <span key={tag} className="zd-vault-pill" style={{ cursor: 'default', fontSize: '0.68rem', padding: '3px 8px' }}>#{tag}</span>
                        ))}
                        {item.tags.length > 4 && (
                          <span className="zd-vault-size-badge">+{item.tags.length - 4} more</span>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* ── New Note Modal ── */}
      {showNewNote && (
        <NewNoteModal
          currentSection={newNotePillar ?? section}
          onClose={() => {
            setShowNewNote(false);
            setNewNotePillar(undefined);
          }}
          onSaved={(item) => {
            setItems((prev) => [item, ...prev]);
            if (quota) setQuota({ ...quota, usedItems: quota.usedItems + 1 });
          }}
        />
      )}

      {/* ── Inspector Drawer ── */}
      {inspecting && (
        <InspectorDrawer
          item={inspecting}
          onClose={() => setInspecting(null)}
          onPin={handlePin}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
