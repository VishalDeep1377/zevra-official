'use client';

import { useState } from 'react';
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
import type { PillarActivityLog } from './types';

const JOURNEY_STEPS = [
  { step: '01', label: 'Research ideas', pillarKey: 'intelligence' },
  { step: '02', label: 'Source model', pillarKey: 'discovery' },
  { step: '03', label: 'Draft database', pillarKey: 'learning' },
  { step: '04', label: 'Code live', pillarKey: 'development' },
  { step: '05', label: 'Creativity', pillarKey: 'creativity' },
  { step: '06', label: 'Automation pipeline', pillarKey: 'research' },
  { step: '07', label: 'Team matchmaker', pillarKey: 'automation' },
  { step: '08', label: 'Publish & ship', pillarKey: 'community' },
] as const;

const ANALYTICS_CURVES = [
  { gold: 'M 0 46 Q 28 24, 58 34 T 118 18 T 170 24', blue: 'M 0 52 Q 36 44, 68 30 T 124 34 T 170 14', b1: 88, b2: 52 },
  { gold: 'M 0 40 Q 30 48, 64 26 T 120 28 T 170 12', blue: 'M 0 48 Q 32 30, 72 38 T 128 22 T 170 26', b1: 76, b2: 64 },
  { gold: 'M 0 50 Q 25 28, 60 22 T 116 32 T 170 16', blue: 'M 0 44 Q 40 20, 76 34 T 130 18 T 170 28', b1: 92, b2: 48 },
  { gold: 'M 0 48 Q 34 32, 62 40 T 112 16 T 170 22', blue: 'M 0 38 Q 30 48, 70 26 T 124 30 T 170 12', b1: 100, b2: 42 },
  { gold: 'M 0 42 Q 28 18, 66 30 T 122 22 T 170 14', blue: 'M 0 50 Q 38 38, 74 20 T 126 36 T 170 20', b1: 84, b2: 68 },
  { gold: 'M 0 46 Q 32 36, 60 18 T 118 28 T 170 10', blue: 'M 0 42 Q 28 26, 68 40 T 124 20 T 170 24', b1: 79, b2: 73 },
  { gold: 'M 0 38 Q 30 22, 64 34 T 120 14 T 170 20', blue: 'M 0 48 Q 34 36, 72 24 T 128 32 T 170 16', b1: 95, b2: 61 },
  { gold: 'M 0 44 Q 26 34, 58 20 T 114 26 T 170 8', blue: 'M 0 50 Q 32 22, 70 32 T 126 16 T 170 18', b1: 98, b2: 86 },
] as const;

interface ActiveJourneyHubProps {
  activeStageIndex: number;
  onSelectStage: (index: number) => void;
  logs: PillarActivityLog[];
}

export default function ActiveJourneyHub({
  activeStageIndex,
  onSelectStage,
  logs,
}: ActiveJourneyHubProps) {
  const [selectedModIdx, setSelectedModIdx] = useState(0);

  const activeStep = JOURNEY_STEPS[activeStageIndex] ?? JOURNEY_STEPS[0];
  const activePillar =
    PILLARS.find((p) => p.key === activeStep.pillarKey) ?? PILLARS[0];

  const pillarLogs = logs
    .filter((l) => l.pillar_key === activePillar.key)
    .slice(0, 2);

  const curve = ANALYTICS_CURVES[activeStageIndex] ?? ANALYTICS_CURVES[0];
  const modules = activePillar.subModules;
  const activeModule = modules[selectedModIdx % modules.length] ?? modules[0];

  return (
    <section
      className="zd-glass zd-journey-hub zd-stagger"
      aria-label="Active Journey and Project Workspace"
    >
      <div className="zd-journey-hub__head">
        <span className="zd-eyebrow" style={{ marginBottom: 0 }}>
          ACTIVE JOURNEY &amp; PROJECT WORKSPACE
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
        {/* Left Pane (~36%): Tight Connected Vertical Stepper */}
        <div className="zd-stepper" role="tablist" aria-label="ZEVRA Pipeline Stages">
          {JOURNEY_STEPS.map((stage, idx) => {
            const isSelected = idx === activeStageIndex;
            return (
              <button
                key={stage.step}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`zd-stepper__item${isSelected ? ' is-active' : ''}`}
                onClick={() => {
                  onSelectStage(idx);
                  setSelectedModIdx(0);
                }}
              >
                <span className="zd-stepper__num">{stage.step}</span>
                <span className="zd-stepper__label">{stage.label}</span>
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
                href="/dashboard/settings"
                className="zd-mini-win__icon"
                aria-label="Workspace settings"
              >
                <Settings size={12} />
              </Link>
              <button
                type="button"
                className="zd-mini-win__icon"
                aria-label="Open command palette"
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

          {/* Top Split Area: Mini Files + AI Chat / Command Log */}
          <div className="zd-mini-win__split">
            <div className="zd-mini-files">
              <div className="zd-mini-files__head">
                <FolderOpen size={11} aria-hidden="true" />
                <span>Mini Files</span>
              </div>
              <div className="zd-mini-files__list">
                {modules.map((mod, idx) => (
                  <button
                    key={mod.title}
                    type="button"
                    className={`zd-mini-file${idx === selectedModIdx % modules.length ? ' is-active' : ''}`}
                    onClick={() => setSelectedModIdx(idx)}
                  >
                    <FileCode2 size={11} aria-hidden="true" />
                    <span>{mod.title}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="zd-mini-console">
              <div className="zd-mini-console__head">
                <span>AI Chat / Command log</span>
                <Terminal size={11} aria-hidden="true" />
              </div>

              <div className="zd-mini-console__entries">
                {pillarLogs.length > 0 ? (
                  pillarLogs.map((log) => (
                    <div key={log.id} className="zd-mini-console__entry">
                      <strong>{activePillar.subtitle}</strong>
                      <p>{log.action}</p>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="zd-mini-console__entry">
                      <strong>{activeModule.title}</strong>
                      <p>{activeModule.description}</p>
                    </div>
                    <button
                      type="button"
                      className="zd-mini-console__prompt"
                      onClick={() =>
                        window.dispatchEvent(new CustomEvent('zevra:open-command'))
                      }
                    >
                      <span>Ask ZEVRA in {activePillar.name}...</span>
                      <kbd>⌘K</kbd>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Bottom 2-Card Telemetry Row */}
          <div className="zd-mini-win__telemetry">
            <div className="zd-mini-tel-card">
              <span className="zd-mini-tel-card__title">Pipeline build</span>
              <div className="zd-mini-bar-row">
                <span>Stage</span>
                <span>{curve.b1}%</span>
              </div>
              <div className="zd-mini-bar">
                <span className="zd-mini-bar__fill zd-mini-bar__fill--blue" style={{ width: `${curve.b1}%` }} />
              </div>
              <div className="zd-mini-bar-row">
                <span>Readiness</span>
                <span>{curve.b2}%</span>
              </div>
              <div className="zd-mini-bar">
                <span className="zd-mini-bar__fill zd-mini-bar__fill--gold" style={{ width: `${curve.b2}%` }} />
              </div>
            </div>

            <div className="zd-mini-tel-card">
              <span className="zd-mini-tel-card__title">Visual analytics</span>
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
                <path d={`${curve.blue} L 170 60 L 0 60 Z`} fill="url(#zdChartBlue)" />
                <path d={curve.blue} fill="none" stroke="#5ba2ff" strokeWidth="1.6" />
                <path d={`${curve.gold} L 170 60 L 0 60 Z`} fill="url(#zdChartGold)" />
                <path d={curve.gold} fill="none" stroke="#f3d69b" strokeWidth="1.8" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
