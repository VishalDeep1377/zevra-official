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
} from 'lucide-react';
import { PILLARS } from '@/lib/pillars/registry';
import ActiveJourneyHub from './ActiveJourneyHub';
import type { DashboardProfile, DashboardWorkspace, PillarActivityLog } from './types';

interface DashboardHomeClientProps {
  profile: DashboardProfile;
  workspace: DashboardWorkspace;
  logs: PillarActivityLog[];
  totalActivityCount: number;
}

export default function DashboardHomeClient({
  profile,
  workspace,
  logs,
  totalActivityCount,
}: DashboardHomeClientProps) {
  const [activeStageIndex, setActiveStageIndex] = useState(0);

  const activePillar = PILLARS[activeStageIndex] ?? PILLARS[0];
  const displayName = profile.full_name || profile.username || 'Builder';

  const handleSheenMove = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
  };

  return (
    <div className="zd-home-grid">
      {/* LEFT COLUMN (~60%): Welcome, Current Workspace, Active Journey Hub */}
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
        </section>

        {/* Card B: Current Workspace Strip */}
        <Link
          href={activePillar.route}
          className="zd-glass zd-glass--sheen zd-project-strip zd-stagger"
          onPointerMove={handleSheenMove}
        >
          <div className="zd-project-strip__info">
            <span className="zd-eyebrow" style={{ marginBottom: 2 }}>
              CURRENT WORKSPACE · {workspace.slug}
            </span>
            <strong className="zd-project-strip__name">{workspace.name}</strong>
          </div>
          <div className="zd-project-strip__right">
            <span className="zd-project-strip__cta">
              <ChevronRight size={17} aria-hidden="true" />
            </span>
          </div>
        </Link>

        {/* Card C: Split 2-Pane Active Journey & Project Workspace Hub */}
        <ActiveJourneyHub
          activeStageIndex={activeStageIndex}
          onSelectStage={setActiveStageIndex}
          logs={logs}
        />
      </div>

      {/* RIGHT COLUMN (~40%): Full-bleed Core Video + Recent Metrics Dock */}
      <div className="zd-bento-right">
        {/* Card D: ZEVRA Core Video Stage */}
        <section
          className="zd-glass zd-core-stage zd-core-stage--video zd-stagger"
          aria-label="ZEVRA Core Showcase"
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

        {/* Card E: Compact RECENT METRICS & PIPELINE Glass Dock */}
        <section className="zd-glass zd-metrics-dock zd-stagger" aria-label="Recent Metrics and Pipeline">
          <div className="zd-metrics-dock__head">
            <span className="zd-eyebrow" style={{ marginBottom: 0 }}>
              RECENT METRICS &amp; PIPELINE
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
            <div className="zd-metric-cell">
              <span className="zd-metric-cell__icon">
                <Activity size={14} aria-hidden="true" />
              </span>
              <div className="zd-metric-cell__copy">
                <strong>{totalActivityCount > 0 ? totalActivityCount : 'Ready'}</strong>
                <span>Activity logs</span>
              </div>
            </div>

            <div className="zd-metric-cell">
              <span className="zd-metric-cell__icon zd-metric-cell__icon--sync">
                <Gauge size={14} aria-hidden="true" />
              </span>
              <div className="zd-metric-cell__copy">
                <strong>
                  <span className="zd-sync-dot" aria-hidden="true" /> Live
                </strong>
                <span>Sync latency</span>
              </div>
            </div>

            <Link href="/dashboard/vault" className="zd-metric-cell zd-metric-cell--link">
              <span className="zd-metric-cell__icon">
                <FolderLock size={14} aria-hidden="true" />
              </span>
              <div className="zd-metric-cell__copy">
                <strong>Vault</strong>
                <span>Knowledge Base</span>
              </div>
            </Link>

            <Link href="/dashboard/automation" className="zd-metric-cell zd-metric-cell--link">
              <span className="zd-metric-cell__icon zd-metric-cell__icon--sync">
                <Bot size={14} aria-hidden="true" />
              </span>
              <div className="zd-metric-cell__copy">
                <strong>Agents</strong>
                <span>Agent workflows</span>
              </div>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
