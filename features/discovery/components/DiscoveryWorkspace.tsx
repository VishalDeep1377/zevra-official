'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Database, Loader2, Send, Sparkles } from 'lucide-react';
import type { AgentEvent, BudgetPolicy, FinalDiscoveryReport } from '../agents/types';
import type { DiscoveryAgentRunSummary, DiscoveryCatalogItem } from '../types';
import MissionControlStrip, {
  INITIAL_AGENT_NODES,
  type AgentNodeUiState,
} from './MissionControlStrip';
import VerdictPanel from './VerdictPanel';
import VerifiedDirectory from './VerifiedDirectory';
import '../discovery.css';

const DEMO_PROMPTS = [
  'I need a free AI tool to create a presentation from a 100-page PDF.',
  'Free open-source local AI coding assistant for my Windows laptop.',
  'Truly free AI tool to transcribe 2-hour lecture recordings.',
];

interface DiscoveryWorkspaceProps {
  workspaceName: string;
  initialCatalog: DiscoveryCatalogItem[];
  catalogSource: 'supabase' | 'fallback_seed';
  initialBookmarks: string[];
  initialRuns: DiscoveryAgentRunSummary[];
}

export default function DiscoveryWorkspace({
  workspaceName,
  initialCatalog,
  catalogSource,
  initialBookmarks,
  initialRuns,
}: DiscoveryWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<'matchmaker' | 'directory'>('matchmaker');
  const [query, setQuery] = useState('');
  const [budgetPolicy, setBudgetPolicy] = useState<BudgetPolicy>('strict_free');
  const [beginnerOnly, setBeginnerOnly] = useState(false);

  const [nodes, setNodes] = useState<AgentNodeUiState[]>(INITIAL_AGENT_NODES);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [report, setReport] = useState<FinalDiscoveryReport | null>(null);
  const [cachedRun, setCachedRun] = useState(false);
  const [totalDurationMs, setTotalDurationMs] = useState<number | null>(null);
  const [vaultStatus, setVaultStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const [bookmarkList, setBookmarkList] = useState<string[]>(initialBookmarks);
  const bookmarkedSlugs = useMemo(() => new Set(bookmarkList), [bookmarkList]);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const urlQuery = new URLSearchParams(window.location.search).get('q');
      if (urlQuery && urlQuery.trim()) {
        setQuery(urlQuery.trim());
      }
    } catch {
      // Ignore URL parse error
    }
    if (initialBookmarks.length === 0) {
      try {
        const localSaved = window.localStorage.getItem('zevra:discovery:bookmarks');
        if (localSaved) {
          const parsed = JSON.parse(localSaved);
          if (Array.isArray(parsed)) {
            setBookmarkList(parsed.filter((v): v is string => typeof v === 'string'));
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [initialBookmarks.length]);

  async function handleToggleBookmark(slug: string) {
    const currentlySaved = bookmarkedSlugs.has(slug);
    const nextList = currentlySaved
      ? bookmarkList.filter((s) => s !== slug)
      : [slug, ...bookmarkList];
    setBookmarkList(nextList);

    try {
      window.localStorage.setItem('zevra:discovery:bookmarks', JSON.stringify(nextList));
    } catch {
      // Ignore storage errors
    }

    try {
      const res = await fetch('/api/discovery/bookmarks', {
        method: currentlySaved ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemSlug: slug }),
      });
      if (!res.ok && res.status !== 503) {
        setBookmarkList(bookmarkList);
      }
    } catch {
      // Keep optimistic local bookmark if offline or table not migrated yet
    }
  }

  async function handleSaveToVault() {
    if (!report || vaultStatus === 'saving' || vaultStatus === 'saved') return;
    setVaultStatus('saving');

    const topTools = report.recommendedOptions.map((o) => o.name).slice(0, 3).join(', ');
    const wfNote = report.recommendedWorkflow
      ? ` · Workflow: ${report.recommendedWorkflow.title}`
      : '';
    const summary = `Recommended: ${topTools || 'Verified tools'}${wfNote}`.slice(0, 580);
    const tags = Array.from(
      new Set([
        'discovery',
        report.taskUnderstanding.budgetPolicy,
        ...report.taskUnderstanding.taskSlugs,
      ])
    ).slice(0, 10);

    const localEntry = {
      id: `local-${Date.now()}`,
      source_pillar: 'discovery',
      item_kind: 'discovery_search',
      title: report.query,
      summary,
      tags,
      payload: report,
      created_at: new Date().toISOString(),
    };

    try {
      const res = await fetch('/api/vault/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourcePillar: 'discovery',
          itemKind: 'discovery_search',
          title: report.query,
          summary,
          tags,
          payload: report,
        }),
      });

      if (res.ok) {
        setVaultStatus('saved');
        return;
      }

      if (res.status === 503) {
        const existingRaw = window.localStorage.getItem('zevra:vault:discovery');
        const existing = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
        const updated = [localEntry, ...(Array.isArray(existing) ? existing : [])].slice(0, 25);
        window.localStorage.setItem('zevra:vault:discovery', JSON.stringify(updated));
        setVaultStatus('saved');
        return;
      }

      setVaultStatus('idle');
      setErrorMsg('Unable to save search to Knowledge Vault.');
    } catch {
      try {
        const existingRaw = window.localStorage.getItem('zevra:vault:discovery');
        const existing = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
        const updated = [localEntry, ...(Array.isArray(existing) ? existing : [])].slice(0, 25);
        window.localStorage.setItem('zevra:vault:discovery', JSON.stringify(updated));
        setVaultStatus('saved');
      } catch {
        setVaultStatus('idle');
      }
    }
  }

  function applySseEvent(ev: AgentEvent) {
    if (ev.type === 'agent_start') {
      setNodes((prev) =>
        prev.map((n) =>
          n.agentNumber === ev.agentNumber
            ? { ...n, status: 'running', modelUsed: ev.modelUsed, summary: ev.message }
            : n
        )
      );
    } else if (ev.type === 'agent_complete') {
      setNodes((prev) =>
        prev.map((n) =>
          n.agentNumber === ev.agentNumber
            ? {
                ...n,
                status: 'done',
                durationMs: ev.durationMs,
                modelUsed: ev.modelUsed,
                summary: ev.summary,
                tracePayload: ev.tracePayload,
              }
            : n
        )
      );
    } else if (ev.type === 'final_report') {
      setReport(ev.report);
      setCachedRun(ev.cached);
      setTotalDurationMs(ev.totalDurationMs);
      setIsRunning(false);
    } else if (ev.type === 'error') {
      setErrorMsg(ev.message);
      setIsRunning(false);
    }
  }

  async function runSearch(promptText?: string) {
    const targetQuery = (promptText ?? query).trim();
    if (targetQuery.length < 3) {
      setErrorMsg('Please describe your task in at least 3 characters.');
      return;
    }

    if (promptText) {
      setQuery(targetQuery);
    }

    // Adjustment 3: abort any in-flight SSE run before launching a new one
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setActiveTab('matchmaker');
    setErrorMsg('');
    setReport(null);
    setVaultStatus('idle');
    setCachedRun(false);
    setTotalDurationMs(null);
    setNodes(INITIAL_AGENT_NODES);
    setIsRunning(true);

    try {
      const response = await fetch('/api/discovery/agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: targetQuery,
          filters: {
            budgetPolicy,
            beginnerFriendlyOnly: beginnerOnly,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        setErrorMsg(errBody?.error || `Request failed (${response.status}).`);
        setIsRunning(false);
        return;
      }

      if (!response.body) {
        setErrorMsg('Streaming response unavailable.');
        setIsRunning(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';

        for (const block of blocks) {
          const lines = block.split('\n');
          const dataLine = lines.find((l) => l.startsWith('data: '));
          if (!dataLine) continue;
          try {
            const parsed = JSON.parse(dataLine.slice(6)) as AgentEvent;
            applySseEvent(parsed);
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMsg('Connection interrupted during 7-agent verification. Please retry.');
    } finally {
      if (abortControllerRef.current === controller) {
        setIsRunning(false);
      }
    }
  }

  return (
    <div className="zd-disc-shell">
      {/* Pillar 02 Header */}
      <header className="zd-disc-header zd-glass">
        <div>
          <p className="zd-disc-eyebrow">Pillar 02 · AI Tools &amp; Models</p>
          <h1 className="zd-disc-title">
            <Compass size={24} color="#38bdf8" />
            <span>ZEVRA Discovery</span>
          </h1>
          <p className="zd-disc-sub">
            7 collaborating AI &amp; verification agents grounded on real capabilities, free-plan
            caps, and official links — zero fake-free trials.
          </p>
        </div>

        <div className="zd-disc-header-actions">
          <span className="zd-disc-chip">
            Workspace: {workspaceName} ·{' '}
            {catalogSource === 'supabase' ? 'Supabase Live' : 'Verified Fallback Catalog'}
          </span>

          <div className="zd-disc-tabs" role="tablist" aria-label="Discovery views">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'matchmaker'}
              className={`zd-disc-tab ${activeTab === 'matchmaker' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('matchmaker')}
            >
              <Sparkles size={14} />
              <span>7-Agent Matchmaker</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'directory'}
              className={`zd-disc-tab ${activeTab === 'directory' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('directory')}
            >
              <Database size={14} />
              <span>Verified Directory ({initialCatalog.length})</span>
            </button>
          </div>
        </div>
      </header>

      {activeTab === 'matchmaker' ? (
        <>
          {/* Command & Filter Bar */}
          <section className="zd-disc-command zd-glass" aria-label="Discovery Prompt">
            <form
              className="zd-disc-prompt-row"
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch();
              }}
            >
              <input
                type="text"
                className="zd-disc-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={400}
                placeholder="Describe what you want to build or accomplish (e.g., free tool to turn a 100-page PDF into slides)..."
              />
              <button type="submit" className="zd-disc-submit" disabled={isRunning}>
                {isRunning ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                <span>{isRunning ? 'Verifying...' : 'Run 7 Agents'}</span>
              </button>
            </form>

            <div className="zd-disc-controls-row">
              <div className="zd-disc-pill-group">
                <button
                  type="button"
                  className={`zd-disc-filter-pill ${budgetPolicy === 'strict_free' ? 'is-active' : ''}`}
                  onClick={() => setBudgetPolicy('strict_free')}
                >
                  Strict Free Only
                </button>
                <button
                  type="button"
                  className={`zd-disc-filter-pill ${budgetPolicy === 'open_source_only' ? 'is-active' : ''}`}
                  onClick={() => setBudgetPolicy('open_source_only')}
                >
                  Open Source Only
                </button>
                <button
                  type="button"
                  className={`zd-disc-filter-pill ${budgetPolicy === 'freemium_ok' ? 'is-active' : ''}`}
                  onClick={() => setBudgetPolicy('freemium_ok')}
                >
                  Include Freemium
                </button>
                <button
                  type="button"
                  className={`zd-disc-filter-pill ${beginnerOnly ? 'is-active' : ''}`}
                  onClick={() => setBeginnerOnly((prev) => !prev)}
                >
                  Beginner Friendly
                </button>
              </div>

              {initialRuns.length > 0 && (
                <div className="zd-disc-pill-group">
                  <span className="zd-disc-demo-label">Recent:</span>
                  {initialRuns.slice(0, 2).map((run) => (
                    <button
                      key={run.id}
                      type="button"
                      className="zd-disc-filter-pill"
                      onClick={() => void runSearch(run.query)}
                    >
                      {run.query.length > 36 ? `${run.query.slice(0, 36)}…` : run.query}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="zd-disc-demo-row">
              <span className="zd-disc-demo-label">Try Demo:</span>
              {DEMO_PROMPTS.map((demo) => (
                <button
                  key={demo}
                  type="button"
                  className="zd-disc-demo-chip"
                  onClick={() => void runSearch(demo)}
                >
                  {demo}
                </button>
              ))}
            </div>

            {errorMsg && (
              <p role="alert" style={{ color: '#fca5a5', fontSize: '0.85rem' }}>
                {errorMsg}
              </p>
            )}
          </section>

          {/* 7-Agent Mission Control Strip */}
          <MissionControlStrip
            nodes={nodes}
            isRunning={isRunning}
            cached={cachedRun}
            totalDurationMs={totalDurationMs}
            trace={report?.agentTrace}
          />

          {/* Grounded 7-Part Verdict */}
          {report && (
            <VerdictPanel
              report={report}
              bookmarkedSlugs={bookmarkedSlugs}
              onToggleBookmark={(slug) => void handleToggleBookmark(slug)}
              vaultStatus={vaultStatus}
              onSaveToVault={() => void handleSaveToVault()}
            />
          )}
        </>
      ) : (
        <VerifiedDirectory
          items={initialCatalog}
          bookmarkedSlugs={bookmarkedSlugs}
          onToggleBookmark={(slug) => void handleToggleBookmark(slug)}
        />
      )}
    </div>
  );
}
