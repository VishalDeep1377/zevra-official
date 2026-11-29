'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Columns2,
  FileCode2,
  FolderOpen,
  MoreHorizontal,
  Settings,
  Terminal,
} from 'lucide-react';
import { PILLARS } from '@/lib/pillars/registry';
import type { UserTokenQuota } from '@/lib/quota/types';
import type { VaultQuotaSummary } from '@/lib/vault/quota';
import type { KnowledgeVaultItem } from '@/features/vault/types';
import type { PillarActivityLog } from './types';

function formatActionLabel(action: string): string {
  const map: Record<string, string> = {
    saved_to_vault: 'Saved item to Knowledge Vault',
    intelligence_command_chat: 'Ran AI Command Chat',
    intelligence_compare: 'Compared AI Models',
    intelligence_verify: 'Verified AI Claims',
    discovery_agent_run: 'Ran 7-Agent Tool Matchmaker',
    career_exported_to_vault: 'Exported Career Plan to Vault',
    career_audit: 'Completed Career Portfolio Audit',
    community_project_created: 'Published Project Showcase',
    community_post_created: 'Posted to Community Pulse',
  };
  if (map[action]) return map[action];
  return action
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function buildActivitySvgPath(logs: PillarActivityLog[], pillarKey: string): {
  allPath: string;
  pillarPath: string;
} {
  // Bucket last 7 days (oldest -> newest)
  const now = new Date();
  const dayKeys: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    dayKeys.push(d.toISOString().slice(0, 10));
  }

  const allCounts = dayKeys.map(
    (dk) => logs.filter((l) => l.created_at.slice(0, 10) === dk).length
  );
  const pillarCounts = dayKeys.map(
    (dk) =>
      logs.filter((l) => l.created_at.slice(0, 10) === dk && l.pillar_key === pillarKey).length
  );

  const maxAll = Math.max(3, ...allCounts);
  const maxPillar = Math.max(2, ...pillarCounts);

  const toPath = (counts: number[], maxVal: number) => {
    const pts = counts.map((c, idx) => {
      const x = Math.round((idx / 6) * 170);
      const y = Math.round(52 - (c / maxVal) * 40);
      return [x, y] as const;
    });
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [cx, cy] = pts[i];
      const mx = Math.round((px + cx) / 2);
      d += ` Q ${mx} ${py}, ${cx} ${cy}`;
    }
    return d;
  };

  return {
    allPath: toPath(allCounts, maxAll),
    pillarPath: toPath(pillarCounts, maxPillar),
  };
}

interface ActiveJourneyHubProps {
  activeStageIndex: number;
  onSelectStage: (index: number) => void;
  logs: PillarActivityLog[];
  tokenQuota: UserTokenQuota | null;
  vaultQuota: VaultQuotaSummary | null;
  vaultItems: KnowledgeVaultItem[];
}

export default function ActiveJourneyHub({
  activeStageIndex,
  onSelectStage,
  logs,
  tokenQuota,
  vaultQuota,
  vaultItems,
}: ActiveJourneyHubProps) {
  const activePillar = PILLARS[activeStageIndex] ?? PILLARS[0];

  const pillarLogs = useMemo(
    () => logs.filter((l) => l.pillar_key === activePillar.key).slice(0, 2),
    [logs, activePillar.key]
  );

  const pillarVaultItems = useMemo(
    () =>
      vaultItems
        .filter((i) => (i.pillar_key ?? i.source_pillar) === activePillar.key)
        .slice(0, 4),
    [vaultItems, activePillar.key]
  );

  const { allPath, pillarPath } = useMemo(
    () => buildActivitySvgPath(logs, activePillar.key),
    [logs, activePillar.key]
  );

  const tokenRemainingPct = tokenQuota
    ? Math.max(0, Math.min(100, Math.round((tokenQuota.remaining / tokenQuota.tokenLimit) * 100)))
    : 100;

  const vaultUsedPct = vaultQuota
    ? Math.max(0, Math.min(100, Math.round(vaultQuota.percentUsed)))
    : 0;

  const pillarSavedCount = vaultQuota?.byPillar?.[activePillar.key]?.count ?? pillarVaultItems.length;

  return (
    <section
      className="zd-glass zd-journey-hub zd-stagger"
      aria-label="8-Pillar Workspace Hub"
    >
      <div className="zd-journey-hub__head">
        <span className="zd-eyebrow" style={{ marginBottom: 0 }}>
          WORKSPACE HUB · 8 CORE PILLARS
        </span>
        <Link
          href={activePillar.route}
          className="zd-journey-hub__more"
          aria-label={`Open ${activePillar.name}`}
          title={`Open ${activePillar.name}`}
        >
          <MoreHorizontal size={16} aria-hidden="true" />
        </Link>
      </div>

      <div className="zd-journey-split">
        {/* Left Pane (~36%): Live 8-Pillar Selector */}
        <div className="zd-stepper" role="tablist" aria-label="ZEVRA 8 Pillars">
          {PILLARS.map((pillar, idx) => {
            const isSelected = idx === activeStageIndex;
            const savedCount = vaultQuota?.byPillar?.[pillar.key]?.count ?? 0;
            return (
              <button
                key={pillar.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`zd-stepper__item${isSelected ? ' is-active' : ''}`}
                onClick={() => onSelectStage(idx)}
              >
                <span className="zd-stepper__num">{pillar.number}</span>
                <span className="zd-stepper__label">
                  {pillar.name}
                  {savedCount > 0 ? ` (${savedCount})` : ''}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Pane (~64%): Frosted OS Mini-Window Preview */}
        <div className="zd-mini-win" role="tabpanel">
          {/* Window Titlebar */}
          <div className="zd-mini-win__bar">
            <span className="zd-mini-win__title">
              <span className="zd-mini-win__num">{activePillar.number}</span>
              <strong>{activePillar.name}</strong>
            </span>
            <div className="zd-mini-win__actions">
              <Link
                href={`/dashboard/vault/${activePillar.key}`}
                className="zd-mini-win__icon"
                aria-label={`${activePillar.name} Vault`}
                title={`Open ${activePillar.name} Vault`}
              >
                <FolderOpen size={12} />
              </Link>
              <Link
                href="/dashboard/settings"
                className="zd-mini-win__icon"
                aria-label="Workspace settings"
                title="Settings"
              >
                <Settings size={12} />
              </Link>
              <button
                type="button"
                className="zd-mini-win__icon"
                aria-label="Open command palette"
                title="Search web or ZEVRA"
                onClick={() => window.dispatchEvent(new CustomEvent('zevra:open-command'))}
              >
                <Columns2 size={12} />
              </button>
              <Link
                href={activePillar.route}
                className="zd-mini-win__launch"
                aria-label={`Launch ${activePillar.name}`}
              >
                <span>Open</span>
                <ArrowUpRight size={12} />
              </Link>
            </div>
          </div>

          {/* Top Split Area: Saved Vault Items + Live Activity */}
          <div className="zd-mini-win__split">
            <div className="zd-mini-files">
              <div className="zd-mini-files__head">
                <FolderOpen size={11} aria-hidden="true" />
                <span>Vault · {activePillar.name}</span>
              </div>
              <div className="zd-mini-files__list">
                {pillarVaultItems.length > 0 ? (
                  pillarVaultItems.map((item) => (
                    <Link
                      key={item.id}
                      href={`/dashboard/vault/${activePillar.key}`}
                      className="zd-mini-file"
                      style={{ textDecoration: 'none' }}
                      title={item.title}
                    >
                      <FileCode2 size={11} aria-hidden="true" />
                      <span>{item.title}</span>
                    </Link>
                  ))
                ) : (
                  activePillar.subModules.slice(0, 3).map((mod) => (
                    <Link
                      key={mod.title}
                      href={activePillar.route}
                      className="zd-mini-file"
                      style={{ textDecoration: 'none' }}
                      title={mod.description}
                    >
                      <FileCode2 size={11} aria-hidden="true" />
                      <span>{mod.title}</span>
                    </Link>
                  ))
                )}
              </div>
            </div>

            <div className="zd-mini-console">
              <div className="zd-mini-console__head">
                <span>Recent Activity</span>
                <Terminal size={11} aria-hidden="true" />
              </div>

              <div className="zd-mini-console__entries">
                {pillarLogs.length > 0 ? (
                  pillarLogs.map((log) => (
                    <div key={log.id} className="zd-mini-console__entry">
                      <strong>{formatActionLabel(log.action)}</strong>
                      <p>{formatRelativeTime(log.created_at)}</p>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="zd-mini-console__entry">
                      <strong>{activePillar.subtitle}</strong>
                      <p>{activePillar.description}</p>
                    </div>
                    <Link
                      href={activePillar.route}
                      className="zd-mini-console__prompt"
                      style={{ textDecoration: 'none' }}
                    >
                      <span>Launch {activePillar.name}</span>
                      <ArrowUpRight size={12} />
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Bottom 2-Card Telemetry Row (Real Data) */}
          <div className="zd-mini-win__telemetry">
            <div className="zd-mini-tel-card">
              <span className="zd-mini-tel-card__title">Live Usage &amp; Storage</span>
              <div className="zd-mini-bar-row">
                <span>AI Tokens</span>
                <span>
                  {tokenQuota
                    ? `${(tokenQuota.remaining / 1000).toFixed(1)}k / ${(tokenQuota.tokenLimit / 1000).toFixed(0)}k`
                    : `${tokenRemainingPct}%`}
                </span>
              </div>
              <div className="zd-mini-bar">
                <span
                  className="zd-mini-bar__fill zd-mini-bar__fill--blue"
                  style={{ width: `${tokenRemainingPct}%` }}
                />
              </div>
              <div className="zd-mini-bar-row">
                <span>Vault Items</span>
                <span>{pillarSavedCount} saved · {vaultUsedPct}%</span>
              </div>
              <div className="zd-mini-bar">
                <span
                  className="zd-mini-bar__fill zd-mini-bar__fill--gold"
                  style={{ width: `${Math.max(vaultUsedPct, pillarSavedCount > 0 ? 8 : 0)}%` }}
                />
              </div>
            </div>

            <div className="zd-mini-tel-card">
              <span className="zd-mini-tel-card__title">7-Day Activity</span>
              <svg
                className="zd-mini-chart"
                viewBox="0 0 170 60"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="zdChartGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#d7ad62" stopOpacity="0.38" />
                    <stop offset="100%" stopColor="#d7ad62" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="zdChartBlue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f8cff" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#4f8cff" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={`${allPath} L 170 60 L 0 60 Z`} fill="url(#zdChartBlue)" />
                <path d={allPath} fill="none" stroke="#5ba2ff" strokeWidth="1.6" />
                <path d={`${pillarPath} L 170 60 L 0 60 Z`} fill="url(#zdChartGold)" />
                <path d={pillarPath} fill="none" stroke="#f3d69b" strokeWidth="1.8" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
