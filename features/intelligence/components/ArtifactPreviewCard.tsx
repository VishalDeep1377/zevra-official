'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileText, Loader2, Presentation } from 'lucide-react';
import type { IntelligenceArtifact } from '../types';
import { useSaveToVault } from '@/features/vault/hooks/useSaveToVault';
import SaveToVaultButton from '@/features/vault/components/SaveToVaultButton';

export async function downloadServerExport(params: {
  format: 'pdf' | 'docx' | 'pptx';
  title: string;
  artifactType: 'document' | 'presentation' | 'code';
  markdownContent: string;
  payload?: IntelligenceArtifact['payload'];
}) {
  const res = await fetch('/api/intelligence/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error('Export failed.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${params.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'zevra'}.${params.format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadMarkdownFile(title: string, markdown: string) {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'zevra'}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function ArtifactPreviewCard({ artifact }: { artifact: IntelligenceArtifact }) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [exporting, setExporting] = useState<string | null>(null);
  const { status: vaultStatus, saveItem } = useSaveToVault();

  const slides = artifact.payload.slides ?? [];
  const currentSlide = slides[slideIndex];

  async function handleSaveArtifact() {
    await saveItem({
      pillarKey: 'intelligence',
      itemType: 'artifact',
      title: artifact.title,
      summary: `Intelligence ${artifact.artifact_type}: ${artifact.title}`,
      contentMd: artifact.markdown_content,
      payload: (artifact.payload ?? {}) as Record<string, unknown>,
      tags: ['intelligence', artifact.artifact_type],
      sourceUrl: '/dashboard/intelligence',
      dedupeKey: artifact.id ? `intelligence:artifact:${artifact.id}` : undefined,
    });
  }

  async function handleExport(fmt: 'pdf' | 'docx' | 'pptx' | 'md') {
    if (fmt === 'md') {
      downloadMarkdownFile(artifact.title, artifact.markdown_content);
      return;
    }
    setExporting(fmt);
    try {
      await downloadServerExport({
        format: fmt,
        title: artifact.title,
        artifactType: artifact.artifact_type,
        markdownContent: artifact.markdown_content,
        payload: artifact.payload,
      });
    } finally {
      setExporting(null);
    }
  }

  return (
    <div
      style={{
        padding: 14,
        borderRadius: 14,
        background: 'rgba(6, 10, 20, 0.72)',
        border: '1px solid rgba(243, 214, 155, 0.34)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.86rem', color: '#fde68a' }}>
          {artifact.artifact_type === 'presentation' ? (
            <Presentation size={15} />
          ) : (
            <FileText size={15} />
          )}
          <span>{artifact.title}</span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
          <SaveToVaultButton
            status={vaultStatus}
            pillarKey="intelligence"
            variant="primary"
            label="Save to Vault"
            onClick={() => { void handleSaveArtifact(); }}
          />
          {(['pdf', 'docx', 'pptx', 'md'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              className="zd-intel-mini-btn"
              disabled={exporting === fmt}
              onClick={() => void handleExport(fmt)}
            >
              {exporting === fmt ? (
                <Loader2 size={10} className="animate-spin" />
              ) : (
                <Download size={10} />
              )}
              <span>{fmt.toUpperCase()}</span>
            </button>
          ))}
        </div>
      </div>

      {artifact.artifact_type === 'presentation' && slides.length > 0 && currentSlide && (
        <div
          style={{
            padding: 12,
            borderRadius: 12,
            background: 'rgba(13, 18, 34, 0.85)',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <strong style={{ fontSize: '0.88rem', color: '#f3d69b' }}>
              Slide {slideIndex + 1}/{slides.length}: {currentSlide.title}
            </strong>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="zd-intel-mini-btn"
                disabled={slideIndex === 0}
                onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                aria-label="Previous slide"
              >
                <ChevronLeft size={12} />
              </button>
              <button
                type="button"
                className="zd-intel-mini-btn"
                disabled={slideIndex >= slides.length - 1}
                onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                aria-label="Next slide"
              >
                <ChevronRight size={12} />
              </button>
            </div>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.8rem', color: '#e2e8f0' }}>
            {currentSlide.bullets.map((b, idx) => (
              <li key={idx}>{b}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
