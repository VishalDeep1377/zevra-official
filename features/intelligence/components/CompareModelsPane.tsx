'use client';

import { useState } from 'react';
import { ArrowRight, Download, Loader2, Sparkles } from 'lucide-react';
import type { UserTokenQuota } from '@/lib/quota/types';
import { MODEL_CATALOG } from '../services/model-router';
import type { ModelOptionId, ResponseMode } from '../types';
import { downloadMarkdownFile, downloadServerExport } from './ArtifactPreviewCard';
import MarkdownRenderer from './MarkdownRenderer';

interface CompareResultItem {
  modelId: ModelOptionId;
  label: string;
  modelUsed: string;
  status: 'ok' | 'error';
  text: string;
  latencyMs: number;
  estimatedTokens: number;
}

interface CompareModelsPaneProps {
  responseMode: ResponseMode;
  selectedDocIds: Set<string>;
  isQuotaExhausted: boolean;
  onQuotaUpdate: (quota: UserTokenQuota) => void;
  onContinueWithWinner: (prompt: string, responseText: string, modelId: ModelOptionId) => void;
}

export default function CompareModelsPane({
  responseMode,
  selectedDocIds,
  isQuotaExhausted,
  onQuotaUpdate,
  onContinueWithWinner,
}: CompareModelsPaneProps) {
  const [prompt, setPrompt] = useState('');
  const [selectedModels, setSelectedModels] = useState<ModelOptionId[]>([
    'gemini-flash',
    'gemini-flash-lite',
    'groq-gpt-oss',
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<CompareResultItem[]>([]);

  function toggleModel(id: ModelOptionId) {
    setSelectedModels((prev) => {
      if (prev.includes(id)) {
        return prev.length > 2 ? prev.filter((m) => m !== id) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  }

  async function runCompare() {
    if (prompt.trim().length < 3) {
      setError('Enter a prompt (at least 3 characters) to compare models.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/intelligence/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          models: selectedModels,
          responseMode,
          selectedDocIds: Array.from(selectedDocIds),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        results?: CompareResultItem[];
        quota?: UserTokenQuota;
        error?: string;
      } | null;
      if (data?.quota) onQuotaUpdate(data.quota);
      if (!res.ok || !data?.results) {
        setError(data?.error || 'Comparison failed.');
        return;
      }
      setResults(data.results);
    } catch {
      setError('Unable to run model comparison.');
    } finally {
      setLoading(false);
    }
  }

  function buildComparisonMarkdown(): string {
    return `# ZEVRA Model Comparison\n\n**Prompt:** ${prompt}\n\n${results
      .map(
        (r) =>
          `## ${r.label} (${r.latencyMs}ms · ~${r.estimatedTokens} tokens)\n\n${r.text}`
      )
      .join('\n\n---\n\n')}`;
  }

  return (
    <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <form
        className="zd-intel-composer zd-intel-glass"
        onSubmit={(e) => {
          e.preventDefault();
          void runCompare();
        }}
      >
        <input
          type="text"
          className="zd-intel-textarea"
          style={{ minHeight: 44, padding: '12px 16px' }}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Enter a prompt to compare 2–3 free models side-by-side..."
        />
        <div className="zd-intel-composer-bar">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {Object.values(MODEL_CATALOG).map((m) => {
              const active = selectedModels.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`zd-intel-pill-btn ${active ? 'is-active' : ''}`}
                  onClick={() => toggleModel(m.id)}
                >
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
          <button type="submit" className="zd-intel-send-btn" disabled={loading || isQuotaExhausted}>
            {loading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            <span>
              {isQuotaExhausted
                ? 'Limit Reached (24h)'
                : loading
                  ? 'Comparing...'
                  : `Compare ${selectedModels.length} Models`}
            </span>
          </button>
        </div>
      </form>

      {error && <p style={{ color: '#fca5a5', fontSize: '0.82rem' }}>{error}</p>}

      <div className="zd-intel-compare-grid">
        {results.map((r) => (
          <article key={r.modelId} className="zd-intel-arena-card zd-intel-glass">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: '0.94rem', color: '#f8fafc' }}>{r.label}</strong>
              <span className="zd-intel-cite-pill">
                {r.status === 'ok' ? `${r.latencyMs}ms · ~${r.estimatedTokens} tok` : 'Unavailable'}
              </span>
            </div>

            <div style={{ flex: '1 1 auto', overflowY: 'auto', maxHeight: 360 }}>
              <MarkdownRenderer content={r.text} />
            </div>

            {r.status === 'ok' && (
              <button
                type="button"
                className="zd-intel-send-btn"
                style={{ justifyContent: 'center' }}
                onClick={() => onContinueWithWinner(prompt, r.text, r.modelId)}
              >
                <span>Continue with Winner</span>
                <ArrowRight size={13} />
              </button>
            )}
          </article>
        ))}
      </div>

      {results.length > 0 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="zd-intel-pill-btn"
            onClick={() => downloadMarkdownFile('model-comparison', buildComparisonMarkdown())}
          >
            <Download size={12} />
            <span>Export MD</span>
          </button>
          <button
            type="button"
            className="zd-intel-pill-btn"
            onClick={() =>
              void downloadServerExport({
                format: 'pdf',
                title: `Model Comparison: ${prompt.slice(0, 60)}`,
                artifactType: 'document',
                markdownContent: buildComparisonMarkdown(),
              })
            }
          >
            <Download size={12} />
            <span>Export PDF</span>
          </button>
        </div>
      )}
    </div>
  );
}
