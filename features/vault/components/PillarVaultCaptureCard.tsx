'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FolderLock } from 'lucide-react';
import type { PillarKey } from '@/lib/pillars/registry';
import { PILLARS } from '@/lib/pillars/registry';
import { useSaveToVault } from '../hooks/useSaveToVault';
import SaveToVaultButton from './SaveToVaultButton';

// ─────────────────────────────────────────────────────────────────────────────
// Config per pillar
// ─────────────────────────────────────────────────────────────────────────────

const PILLAR_CAPTURE_CONFIG: Partial<Record<PillarKey, {
  itemType: string;
  titlePlaceholder: string;
  contentLabel: string;
  contentPlaceholder: string;
  defaultTags: string[];
}>> = {
  learning: {
    itemType: 'roadmap',
    titlePlaceholder: 'e.g. PyTorch Fundamentals study note',
    contentLabel: 'Study Note / Learning Roadmap (Markdown)',
    contentPlaceholder: '## Key Concepts\n\n- ...\n\n## Resources\n\n- ...',
    defaultTags: ['learning', 'notes'],
  },
  development: {
    itemType: 'code',
    titlePlaceholder: 'e.g. Next.js App Router auth pattern',
    contentLabel: 'Code Snippet / Architecture Spec (Markdown)',
    contentPlaceholder: '```typescript\n// your code here\n```\n\n## Notes\n\n- ...',
    defaultTags: ['development', 'code'],
  },
  creativity: {
    itemType: 'creative_prompt',
    titlePlaceholder: 'e.g. ZEVRA brand identity prompt',
    contentLabel: 'Creative Prompt / Storyboard (Markdown)',
    contentPlaceholder: '## Concept\n\n...\n\n## Style Notes\n\n- ...',
    defaultTags: ['creativity', 'design'],
  },
  research: {
    itemType: 'research_brief',
    titlePlaceholder: 'e.g. RAG pipeline literature review',
    contentLabel: 'Research Brief / Dataset Note (Markdown)',
    contentPlaceholder: '## Abstract\n\n...\n\n## Key Findings\n\n- ...\n\n## References\n\n- ...',
    defaultTags: ['research'],
  },
  automation: {
    itemType: 'workflow',
    titlePlaceholder: 'e.g. Weekly digest notification pipeline',
    contentLabel: 'Workflow Blueprint / Trigger Config (Markdown)',
    contentPlaceholder: '## Trigger\n\n...\n\n## Steps\n\n1. ...\n\n## Output\n\n...',
    defaultTags: ['automation', 'workflow'],
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface PillarVaultCaptureCardProps {
  pillarKey: PillarKey;
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function PillarVaultCaptureCard({ pillarKey }: PillarVaultCaptureCardProps) {
  const config = PILLAR_CAPTURE_CONFIG[pillarKey];
  const pillar = PILLARS.find((p) => p.key === pillarKey);
  const { status, saveItem, reset } = useSaveToVault();

  const [title, setTitle] = useState('');
  const [contentMd, setContentMd] = useState('');
  const [tags, setTags] = useState(config?.defaultTags.join(', ') ?? '');

  if (!config || !pillar) return null;

  async function handleSave() {
    if (!title.trim()) return;
    await saveItem({
      pillarKey,
      itemType: config!.itemType,
      title: title.trim(),
      contentMd: contentMd.trim() || null,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      sourceUrl: pillar!.route,
      dedupeKey: null, // new item each time from this form
    });
    if (status !== 'error' && status !== 'quota_exceeded') {
      setTitle('');
      setContentMd('');
      setTags(config!.defaultTags.join(', '));
    }
  }

  return (
    <section
      className="zd-glass"
      style={{
        padding: '20px 22px',
        borderRadius: 18,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        borderColor: `${pillar.accent}33`,
      }}
      aria-label="Save to Knowledge Vault"
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#fbbf24', display: 'grid', placeItems: 'center' }}>
            <FolderLock size={16} />
          </span>
          <span style={{ fontSize: '0.82rem', fontWeight: 760, color: '#f1f5f9', letterSpacing: '0.01em' }}>
            Save to Knowledge Vault
          </span>
          <span
            style={{
              fontSize: '0.63rem',
              fontWeight: 760,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              padding: '3px 9px',
              borderRadius: 999,
              border: `1px solid ${pillar.accent}`,
              color: pillar.accent,
              opacity: 0.85,
            }}
          >
            {pillar.number} {pillar.name}
          </span>
        </div>
        <Link
          href={`/dashboard/vault/${pillarKey}`}
          style={{
            fontSize: '0.7rem',
            color: 'rgba(203,213,225,0.6)',
            textDecoration: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          Open {pillar.name} Vault →
        </Link>
      </div>

      {/* Title Field */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <label style={{ fontSize: '0.72rem', fontWeight: 650, color: 'rgba(203,213,225,0.7)' }}>
          Title *
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => { setTitle(e.target.value); if (status !== 'idle') reset(); }}
          placeholder={config.titlePlaceholder}
          style={{
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 10,
            color: '#f1f5f9',
            fontSize: '0.84rem',
            padding: '8px 12px',
            outline: 'none',
            fontFamily: 'inherit',
            transition: 'border-color 0.16s ease',
          }}
          onFocus={(e) => { e.currentTarget.style.borderColor = 'rgba(251,191,36,0.4)'; }}
          onBlur={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; }}
        />
      </div>

      {/* Content Field */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <label style={{ fontSize: '0.72rem', fontWeight: 650, color: 'rgba(203,213,225,0.7)' }}>
          {config.contentLabel}
        </label>
        <textarea
          value={contentMd}
          onChange={(e) => setContentMd(e.target.value)}
          placeholder={config.contentPlaceholder}
          rows={5}
          style={{
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 10,
            color: '#f1f5f9',
            fontSize: '0.82rem',
            padding: '9px 12px',
            outline: 'none',
            fontFamily: 'ui-monospace, "Cascadia Code", "Fira Code", monospace',
            resize: 'vertical',
            lineHeight: 1.5,
            transition: 'border-color 0.16s ease',
          }}
          onFocus={(e) => { e.currentTarget.style.borderColor = 'rgba(251,191,36,0.4)'; }}
          onBlur={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; }}
        />
      </div>

      {/* Tags & Save button */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 140, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <label style={{ fontSize: '0.72rem', fontWeight: 650, color: 'rgba(203,213,225,0.7)' }}>
            Tags (comma-separated)
          </label>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder={config.defaultTags.join(', ')}
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 10,
              color: '#f1f5f9',
              fontSize: '0.8rem',
              padding: '7px 11px',
              outline: 'none',
              fontFamily: 'inherit',
            }}
          />
        </div>
        <SaveToVaultButton
          status={status}
          pillarKey={pillarKey}
          variant="primary"
          label={`Save ${config.itemType === 'roadmap' ? 'Roadmap' : config.itemType === 'code' ? 'Code' : config.itemType === 'creative_prompt' ? 'Prompt' : config.itemType === 'research_brief' ? 'Brief' : 'Workflow'}`}
          onClick={() => { void handleSave(); }}
          disabled={!title.trim()}
        />
      </div>

      {status === 'error' && (
        <p style={{ fontSize: '0.74rem', color: '#fca5a5', margin: 0 }}>
          Failed to save. Please try again.
        </p>
      )}
    </section>
  );
}
