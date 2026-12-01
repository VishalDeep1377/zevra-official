'use client';

import { useState, type PointerEvent } from 'react';
import Link from 'next/link';
import {
  Activity,
  Bot,
  ChevronRight,
  FolderLock,
  Gauge,
  MoreHorizontal,
  UserPlus,
  Users,
} from 'lucide-react';
import { PILLARS } from '@/lib/pillars/registry';
import type { UserTokenQuota } from '@/lib/quota/types';
import type { VaultQuotaSummary } from '@/lib/vault/quota';
import type { MemberStats } from '@/lib/community/member-stats';
import type { KnowledgeVaultItem } from '@/features/vault/types';
import ActiveJourneyHub from './ActiveJourneyHub';
import type { DashboardProfile, DashboardWorkspace, PillarActivityLog } from './types';

interface DashboardHomeClientProps {
  profile: DashboardProfile;
  workspace: DashboardWorkspace;
  logs: PillarActivityLog[];
  totalActivityCount: number;
  tokenQuota: UserTokenQuota | null;
  vaultQuota: VaultQuotaSummary | null;
  vaultItems: KnowledgeVaultItem[];
  memberStats?: MemberStats;
}

export default function DashboardHomeClient({
  profile,
  workspace,
  logs,
  totalActivityCount,
  tokenQuota,
  vaultQuota,
  vaultItems,
  memberStats,
}: DashboardHomeClientProps) {
  const [activeStageIndex, setActiveStageIndex] = useState(0);

  const activePillar = PILLARS[activeStageIndex] ?? PILLARS[0];
  const displayName = profile.full_name || profile.username || 'Builder';

  const tokensLeftLabel = tokenQuota
    ? `${(tokenQuota.remaining / 1000).toFixed(1)}k`
    : 'Ready';

  const vaultMbLabel = vaultQuota
    ? `${(vaultQuota.usedBytes / (1024 * 1024)).toFixed(2)} MB`
    : '0.00 MB';

  const handleSheenMove = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
  };

  const handleVideoTilt = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 10;   // ±5°
    const y = ((e.clientY - rect.top)  / rect.height - 0.5) * -10;
    e.currentTarget.style.transform =
      `perspective(900px) rotateX(${y.toFixed(2)}deg) rotateY(${x.toFixed(2)}deg) scale3d(1.025,1.025,1.025)`;
  };

  const handleVideoTiltReset = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.transform = '';
  };

  return (
    <div className="zd-home-grid">
      {/* LEFT COLUMN (~60%): Welcome, Current Workspace, 8-Pillar Workspace Hub */}
      <div className="zd-bento-left">
        {/* Card A: Compact Welcome Glass Header */}
        <section
          className="zd-glass zd-glass--sheen zd-welcome-card zd-stagger"
          onPointerMove={handleSheenMove}
        >
          <h1 className="zd-welcome-card__title">Welcome, {displayName}.</h1>
          <div className="zd-welcome-card__meta">
            <span className="zd-pill zd-pill--gold">
              <span className="zd-pulse-dot" aria-hidden="true" />
              <span>ACTIVE JOURNEY</span>
            </span>
            <div className="zd-welcome-card__badges">
              <span className="zd-pill">PLAN: {profile.plan_tier.toUpperCase()}</span>
              <span className="zd-pill">ROLE: {profile.role.toUpperCase()}</span>
            </div>
          </div>

          {/* Mobile-only inline ZEVRA Core Video inside Welcome card */}
          <div className="zd-welcome-mobile-video" aria-label="ZEVRA Core Showcase">
            <video
              className="zd-core-video zd-core-video--mobile"
              src="/videos/zevra-core.mp4"
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
            />
          </div>
        </section>

        {/* Card B: Quick Jump to Selected Pillar */}
        <Link
          href={activePillar.route}
          className="zd-glass zd-glass--sheen zd-project-strip zd-stagger"
          onPointerMove={handleSheenMove}
        >
          <div className="zd-project-strip__info">
            <span className="zd-eyebrow" style={{ marginBottom: 2 }}>
              {workspace.name.toUpperCase()} · PILLAR {activePillar.number}
            </span>
            <strong className="zd-project-strip__name">
              {activePillar.name} — {activePillar.subtitle}
            </strong>
          </div>
          <div className="zd-project-strip__right">
            <span className="zd-project-strip__cta">
              <ChevronRight size={17} aria-hidden="true" />
            </span>
          </div>
        </Link>

        {/* Card C: Split 2-Pane 8-Pillar Workspace Hub */}
        <ActiveJourneyHub
          activeStageIndex={activeStageIndex}
          onSelectStage={setActiveStageIndex}
          logs={logs}
          tokenQuota={tokenQuota}
          vaultQuota={vaultQuota}
          vaultItems={vaultItems}
        />
      </div>

      {/* RIGHT COLUMN (~40%): Full-bleed Core Video + Live Metrics Dock */}
      <div className="zd-bento-right">
        {/* Card D: ZEVRA Core Video Stage */}
        <section
          className="zd-glass zd-core-stage zd-core-stage--video zd-stagger"
          aria-label="ZEVRA Core Showcase"
          onPointerMove={handleVideoTilt}
          onPointerLeave={handleVideoTiltReset}
        >
          <video
            className="zd-core-video"
            src="/videos/zevra-core.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
          />
        </section>

        {/* Card E: Compact LIVE METRICS & QUICK LINKS Glass Dock */}
        <section className="zd-glass zd-metrics-dock zd-stagger" aria-label="Workspace Telemetry">
          <div className="zd-metrics-dock__head">
            <span className="zd-eyebrow" style={{ marginBottom: 0 }}>
              LIVE WORKSPACE TELEMETRY
            </span>
            <Link
              href="/dashboard/vault"
              className="zd-metrics-dock__more"
              aria-label="Open Knowledge Vault"
            >
              <MoreHorizontal size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="zd-metrics-row">
            <Link href="/dashboard/intelligence" className="zd-metric-cell zd-metric-cell--link">
              <span className="zd-metric-cell__icon zd-metric-cell__icon--sync">
                <Gauge size={14} aria-hidden="true" />
              </span>
              <div className="zd-metric-cell__copy">
                <strong>{tokensLeftLabel}</strong>
                <span>Tokens left</span>
              </div>
            </Link>

            <Link href="/dashboard/vault" className="zd-metric-cell zd-metric-cell--link">
              <span className="zd-metric-cell__icon">
                <FolderLock size={14} aria-hidden="true" />
              </span>
              <div className="zd-metric-cell__copy">
                <strong>{vaultQuota?.usedItems ?? vaultItems.length} items</strong>
                <span>{vaultMbLabel}</span>
              </div>
            </Link>

            <Link href="/dashboard/profile" className="zd-metric-cell zd-metric-cell--link">
              <span className="zd-metric-cell__icon">
                <Activity size={14} aria-hidden="true" />
              </span>
              <div className="zd-metric-cell__copy">
                <strong>{totalActivityCount > 0 ? totalActivityCount : 'Ready'}</strong>
                <span>Proof of work</span>
              </div>
            </Link>

            <Link href="/dashboard/discovery" className="zd-metric-cell zd-metric-cell--link">
              <span className="zd-metric-cell__icon zd-metric-cell__icon--sync">
                <Bot size={14} aria-hidden="true" />
              </span>
              <div className="zd-metric-cell__copy">
                <strong>7-Agent</strong>
                <span>Tool Finder</span>
              </div>
            </Link>
          </div>

          <div className="zd-metrics-community" aria-label="Club Community Reach">
            <Link href="/dashboard/community/pulse" className="zd-metrics-community__pill">
              <Users size={13} aria-hidden="true" />
              <strong>{memberStats?.profilesCount ?? 0}</strong>
              <span>Active Builders</span>
            </Link>
            <Link href="/dashboard/community/squads" className="zd-metrics-community__pill">
              <UserPlus size={13} aria-hidden="true" />
              <strong>{memberStats?.applicationsCount ?? 0}</strong>
              <span>Club Applicants</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
