'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Database,
  FileText,
  History,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Terminal,
} from 'lucide-react';
import {
  formatTimeUntilReset,
  type UserTokenQuota,
} from '@/lib/quota/types';
import type { AgentEvent, BudgetPolicy, FinalDiscoveryReport } from '../agents/types';
import type { DiscoveryAgentRunSummary, DiscoveryCatalogItem } from '../types';
import MissionControlStrip, {
  INITIAL_AGENT_NODES,
  type AgentNodeUiState,
} from './MissionControlStrip';
import VerdictPanel from './VerdictPanel';
import VerifiedDirectory from './VerifiedDirectory';
import { useSaveToVault } from '@/features/vault/hooks/useSaveToVault';
import '../discovery.css';

interface StarterItem {
  title: string;
  subtitle: string;
  prompt: string;
  tone: 'gold' | 'sapphire' | 'violet';
  icon: 'pdf' | 'code' | 'mic';
}

const STARTER_CARDS: StarterItem[] = [
  {
    title: '100-Page PDF to Slides',
    subtitle: 'Free deck workflow',
    prompt: 'I need a free AI tool to create a presentation from a 100-page PDF.',
    tone: 'gold',
    icon: 'pdf',
  },
  {
    title: 'Local Open-Source Coder',
    subtitle: 'Windows laptop LLMs',
    prompt: 'Free open-source local AI coding assistant for my Windows laptop.',
    tone: 'sapphire',
    icon: 'code',
  },
  {
    title: 'Transcribe 2-Hr Lectures',
    subtitle: 'Zero-cost audio notes',
    prompt: 'Truly free AI tool to transcribe 2-hour lecture recordings.',
    tone: 'violet',
    icon: 'mic',
  },
];

interface DiscoveryWorkspaceProps {
  workspaceName: string;
  initialCatalog: DiscoveryCatalogItem[];
  catalogSource: 'supabase' | 'fallback_seed';
  initialBookmarks: string[];
  initialRuns: DiscoveryAgentRunSummary[];
  initialQuota: UserTokenQuota;
}

export default function DiscoveryWorkspace({
  workspaceName,
  initialCatalog,
  catalogSource,
  initialBookmarks,
  initialRuns,
  initialQuota,
}: DiscoveryWorkspaceProps) {
  const [quota, setQuota] = useState<UserTokenQuota>(initialQuota);
  const [activeTab, setActiveTab] = useState<'matchmaker' | 'directory'>('matchmaker');
  const [query, setQuery] = useState('');
  const [budgetPolicy, setBudgetPolicy] = useState<BudgetPolicy>('strict_free');
  const [beginnerOnly, setBeginnerOnly] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);

  const [nodes, setNodes] = useState<AgentNodeUiState[]>(INITIAL_AGENT_NODES);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [report, setReport] = useState<FinalDiscoveryReport | null>(null);
  const [cachedRun, setCachedRun] = useState(false);
  const [totalDurationMs, setTotalDurationMs] = useState<number | null>(null);
  const { status: vaultStatus, saveItem: saveToVaultItem, reset: resetVault } = useSaveToVault();

  const [bookmarkList, setBookmarkList] = useState<string[]>(initialBookmarks);
  const bookmarkedSlugs = useMemo(() => new Set(bookmarkList), [bookmarkList]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-expand composer textarea as user types (matches Intelligence chat)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [query]);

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
      const matchedItem = initialCatalog.find((c) => c.slug === slug);
      const res = await fetch('/api/discovery/bookmarks', {
        method: currentlySaved ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          currentlySaved
            ? { itemSlug: slug }
            : {
                itemSlug: slug,
                saveToVaultFlag: true,
                title: matchedItem?.name ?? slug,
                summary: matchedItem?.tagline ?? `Bookmarked tool: ${slug}`,
                contentMd: matchedItem
                  ? `**${matchedItem.name}** (${matchedItem.vendor} · ${matchedItem.category})\n\n${matchedItem.tagline}\n\n- **Tier:** ${matchedItem.pricing_tier}\n- **Free Limits:** ${matchedItem.free_plan_limits.summary}\n- **Official URL:** ${matchedItem.official_url}`
                  : null,
                tags: matchedItem ? ['discovery', matchedItem.category, matchedItem.pricing_tier] : ['discovery'],
              }
        ),
      });
      if (!res.ok && res.status !== 503) {
        setBookmarkList(bookmarkList);
      } else if (res.ok && !currentlySaved) {
        const json = (await res.json().catch(() => ({}))) as { vaultItem?: { id?: string; title?: string } };
        if (json.vaultItem?.id && typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('zevra:vault-saved', {
              detail: {
                pillarKey: 'discovery',
                title: json.vaultItem.title ?? matchedItem?.name ?? slug,
                itemId: json.vaultItem.id,
              },
            })
          );
        }
      }
    } catch {
      // Keep optimistic local bookmark if offline or table not migrated yet
    }
  }

  async function handleSaveToVault() {
    if (!report || vaultStatus === 'saving' || vaultStatus === 'saved') return;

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

    const contentMd = [
      `# ${report.query}`,
      '',
      `**Core Goal:** ${report.taskUnderstanding.coreGoal}`,
      '',
      '## Recommended Options',
      ...report.recommendedOptions.map(
        (o) => `- **${o.name}** (${o.pricingTier}): ${o.whyItFits} — [Official](${o.officialUrl})`
      ),
      ...(report.recommendedWorkflow
        ? ['', `## Recommended Workflow: ${report.recommendedWorkflow.title}`, report.recommendedWorkflow.description]
        : []),
      '',
      `> **Honest Note:** ${report.overallHonestyNote}`,
    ].join('\n');

    const dedupeSlug = report.query
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 80);

    await saveToVaultItem({
      pillarKey: 'discovery',
      itemType: 'verdict',
      title: report.query,
      summary,
      contentMd,
      tags,
      sourceUrl: '/dashboard/discovery',
      dedupeKey: `discovery:verdict:${dedupeSlug || 'search'}`,
      payload: report as unknown as Record<string, unknown>,
    });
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

  function handleStopRun() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsRunning(false);
  }

  async function refreshQuota() {
    try {
      const res = await fetch('/api/intelligence/quota');
      if (res.ok) {
        const data = (await res.json()) as { quota?: UserTokenQuota };
        if (data.quota) setQuota(data.quota);
      }
    } catch {
      // Non-fatal
    }
  }

  async function runSearch(promptText?: string) {
    if (quota.isExhausted) {
      setErrorMsg(
        `Daily token limit (${quota.tokenLimit.toLocaleString()}) reached. Resets in ${formatTimeUntilReset(quota.resetsAt)}.`
      );
      return;
    }
    const targetQuery = (promptText ?? query).trim();
    if (targetQuery.length < 3) {
      setErrorMsg('Please describe your task in at least 3 characters.');
      return;
    }

    if (promptText) {
      setQuery(targetQuery);
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setActiveTab('matchmaker');
    setRecentOpen(false);
    setErrorMsg('');
    setReport(null);
    resetVault();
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
        const errBody = (await response.json().catch(() => null)) as {
          error?: string;
          quota?: UserTokenQuota;
        } | null;
        if (errBody?.quota) setQuota(errBody.quota);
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
      void refreshQuota();
    }
  }

  return (
    <div className="zd-disc-shell">
      {/* 1. Frameless Single-Row Header */}
      <header className="zd-disc-header">
        <div className="zd-disc-brand">
          <span className="zd-disc-orb" aria-hidden="true">
            <Compass size={19} />
          </span>
          <h1 className="zd-disc-title">ZEVRA Discovery</h1>
        </div>

        <div className="zd-disc-header-right">
          <div className="zd-disc-header-meta">
            <span
              className="zd-disc-live-pill"
              title={`Workspace: ${workspaceName} · ${
                catalogSource === 'supabase' ? 'Supabase Live' : 'Verified Fallback Catalog'
              }`}
            >
              <span className="zd-disc-live-dot" aria-hidden="true" />
              <span>
                {initialCatalog.length} {catalogSource === 'supabase' ? 'Live' : 'Seed'}
              </span>
            </span>

            <span
              className="zd-disc-live-pill"
              style={
                quota.isExhausted
                  ? {
                      background: 'rgba(239,68,68,0.14)',
                      borderColor: 'rgba(248,113,113,0.42)',
                      color: '#fecaca',
                    }
                  : undefined
              }
              title={`Resets in ${formatTimeUntilReset(quota.resetsAt)}`}
            >
              <span>
                {quota.tokensUsed.toLocaleString()} / {quota.tokenLimit.toLocaleString()} tok
                {quota.isExhausted ? ` · Reset ${formatTimeUntilReset(quota.resetsAt)}` : ''}
              </span>
            </span>

            {initialRuns.length > 0 && (
              <button
                type="button"
                className="zd-disc-recent-btn"
                onClick={() => setRecentOpen((prev) => !prev)}
              >
                <History size={13} />
                <span>Recent ({initialRuns.length})</span>
              </button>
            )}
          </div>

          <div className="zd-disc-segmented" role="tablist" aria-label="Discovery views">
            <span
              aria-hidden="true"
              className={`zd-disc-segmented-thumb ${
                activeTab === 'directory' ? 'is-directory' : ''
              }`}
            />
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'matchmaker'}
              className={`zd-disc-seg-btn ${activeTab === 'matchmaker' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('matchmaker')}
            >
              <Sparkles size={14} />
              <span>AI Matchmaker</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'directory'}
              className={`zd-disc-seg-btn ${activeTab === 'directory' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('directory')}
            >
              <Database size={14} />
              <span>Directory ({initialCatalog.length})</span>
            </button>
          </div>
        </div>
      </header>

      {activeTab === 'matchmaker' ? (
        <div className="zd-disc-stage">
          {/* 2.1 Minimal Editorial Headline */}
          <div className={`zd-disc-headline-wrap ${report ? 'is-compact' : ''}`}>
            <h2 className="zd-disc-headline">
              Find the right AI without{' '}
              <span className="zd-disc-headline-accent">fake-free traps.</span>
            </h2>
          </div>

          {/* 2.2 Unified Liquid Glass Command Composer */}
          <form
            className="zd-disc-composer"
            onSubmit={(e) => {
              e.preventDefault();
              if (!isRunning) void runSearch();
            }}
          >
            <textarea
              ref={textareaRef}
              className="zd-disc-textarea"
              rows={1}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (!isRunning) void runSearch();
                }
              }}
              maxLength={400}
              placeholder="Describe what you want to build or accomplish..."
              aria-label="Describe what you want to build or accomplish"
            />

            <div className="zd-disc-toolbar">
              <div className="zd-disc-chip-row" role="group" aria-label="Pricing and skill filters">
                {(
                  [
                    ['strict_free', 'Strict Free'],
                    ['open_source_only', 'Open Source'],
                    ['freemium_ok', 'Freemium'],
                  ] as const
                ).map(([policyKey, label]) => {
                  const active = budgetPolicy === policyKey;
                  return (
                    <button
                      key={policyKey}
                      type="button"
                      className={`zd-disc-chip ${active ? 'is-active' : ''}`}
                      onClick={() => setBudgetPolicy(policyKey)}
                    >
                      {active && <span className="zd-disc-chip-dot" aria-hidden="true" />}
                      <span>{label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`zd-disc-chip ${beginnerOnly ? 'is-active' : ''}`}
                  onClick={() => setBeginnerOnly((prev) => !prev)}
                >
                  {beginnerOnly && <span className="zd-disc-chip-dot" aria-hidden="true" />}
                  <span>Beginner</span>
                </button>
              </div>

              <div className="zd-disc-cta-group">
                {isRunning && (
                  <button
                    type="button"
                    className="zd-disc-stop-btn"
                    onClick={handleStopRun}
                    aria-label="Stop 7-agent run"
                  >
                    <Square size={11} fill="currentColor" />
                    <span>Stop</span>
                  </button>
                )}
                <button
                  type="submit"
                  className={`zd-disc-run-btn ${isRunning ? 'is-running' : ''}`}
                  disabled={isRunning || quota.isExhausted}
                >
                  {isRunning ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Running Agents...</span>
                    </>
                  ) : quota.isExhausted ? (
                    <span>Locked ({formatTimeUntilReset(quota.resetsAt)})</span>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      <span>Run 7 Agents</span>
                      <ArrowRight size={14} className="zd-disc-run-arrow" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {recentOpen && initialRuns.length > 0 && (
            <div className="zd-disc-recent-drawer" aria-label="Recent searches">
              <span style={{ fontSize: '0.73rem', color: '#94a3b8', fontWeight: 600 }}>
                Recent:
              </span>
              {initialRuns.map((run) => (
                <button
                  key={run.id}
                  type="button"
                  className="zd-disc-chip"
                  onClick={() => void runSearch(run.query)}
                >
                  <span>{run.query.length > 42 ? `${run.query.slice(0, 42)}…` : run.query}</span>
                </button>
              ))}
            </div>
          )}

          {errorMsg && (
            <p role="alert" style={{ color: '#fca5a5', fontSize: '0.84rem', marginTop: 10 }}>
              {errorMsg}
            </p>
          )}

          {/* 2.3 Symmetrical 3-Column Quick-Starter Cards */}
          <div className="zd-disc-starter-grid" aria-label="Quick-start discovery prompts">
            {STARTER_CARDS.map((card) => (
              <button
                key={card.title}
                type="button"
                className="zd-disc-starter"
                onClick={() => void runSearch(card.prompt)}
              >
                <span className={`zd-disc-starter-icon zd-disc-starter-icon--${card.tone}`}>
                  {card.icon === 'pdf' && <FileText size={16} />}
                  {card.icon === 'code' && <Terminal size={16} />}
                  {card.icon === 'mic' && <Mic size={16} />}
                </span>
                <span className="zd-disc-starter-text">
                  <span className="zd-disc-starter-title" style={{ display: 'block' }}>
                    {card.title}
                  </span>
                  <span className="zd-disc-starter-sub" style={{ display: 'block' }}>
                    {card.subtitle}
                  </span>
                </span>
                <ArrowUpRight size={15} className="zd-disc-starter-arrow" />
              </button>
            ))}
          </div>

          {/* 3. Connected 7-Agent Orbital Pipeline Rail */}
          <MissionControlStrip
            nodes={nodes}
            isRunning={isRunning}
            cached={cachedRun}
            totalDurationMs={totalDurationMs}
            trace={report?.agentTrace}
          />

          {/* 4. Grounded 7-Part Verdict */}
          {report && (
            <VerdictPanel
              report={report}
              bookmarkedSlugs={bookmarkedSlugs}
              onToggleBookmark={(slug) => void handleToggleBookmark(slug)}
              vaultStatus={vaultStatus}
              onSaveToVault={() => void handleSaveToVault()}
            />
          )}
        </div>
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
