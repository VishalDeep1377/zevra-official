'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Flame, Sparkles, Zap } from 'lucide-react';
import type { HeatmapCell, StreakStats } from '../types';

interface ProofOfWorkCardProps {
  stats: StreakStats;
}

interface TooltipState {
  x: number;
  y: number;
  cell: HeatmapCell;
}

function formatTooltipDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function ProofOfWorkCard({ stats }: ProofOfWorkCardProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const todayIso = new Date().toLocaleDateString('en-CA');

  // Auto-scroll to the rightmost edge on mount so the current month & active streak are visible
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollLeft = el.scrollWidth;
  }, [stats.weeks.length]);

  const showTooltip = (
    e: React.MouseEvent<HTMLButtonElement> | React.FocusEvent<HTMLButtonElement>,
    cell: HeatmapCell
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({
      x: rect.left + rect.width / 2,
      y: rect.top,
      cell,
    });
  };

  const hideTooltip = () => setTooltip(null);

  return (
    <section className="zd-prof-pow-card" aria-label="8-Pillar Proof of Work and Streak">
      <div className="zd-prof-pow-head">
        <h2 className="zd-prof-pow-title">8-Pillar Proof of Work</h2>

        <div className="zd-prof-stat-pills">
          <span className="zd-prof-stat-pill is-streak">
            <Flame size={14} />
            <span>{stats.currentStreak}d Streak</span>
          </span>
          <span className="zd-prof-stat-pill is-best">
            <Zap size={14} />
            <span>Best: {stats.longestStreak}d</span>
          </span>
          <span className="zd-prof-stat-pill is-actions">
            <Sparkles size={14} />
            <span>{stats.totalContributions} Actions</span>
          </span>
        </div>
      </div>

      {/* 53-Week GitHub-Style Contribution Heatmap */}
      <div className="zd-prof-heatmap-wrap">
        <div
          ref={scrollerRef}
          className="zd-prof-heatmap-scroller"
          aria-label="52-week contribution calendar"
        >
          <div className="zd-prof-heatmap-board">
            <div className="zd-prof-months-row" aria-hidden="true">
              <span />
              {stats.monthLabels.map((m) => (
                <span
                  key={`${m.label}-${m.weekIndex}`}
                  className="zd-prof-month-label"
                  style={{ gridColumn: m.weekIndex + 2 }}
                >
                  {m.label}
                </span>
              ))}
            </div>

            <div className="zd-prof-grid-area">
              <div className="zd-prof-day-labels" aria-hidden="true">
                <span />
                <span>Mon</span>
                <span />
                <span>Wed</span>
                <span />
                <span>Fri</span>
                <span />
              </div>

              <div className="zd-prof-weeks-grid" role="grid" aria-label="Activity grid">
                {stats.weeks.map((week, weekIdx) => (
                  <div key={weekIdx} className="zd-prof-week-col" role="row">
                    {week.map((cell) => {
                      const isFuture = cell.date > todayIso;
                      const label =
                        cell.count === 0
                          ? `No activity on ${formatTooltipDate(cell.date)}`
                          : `${cell.count} ${cell.count === 1 ? 'action' : 'actions'} on ${formatTooltipDate(
                              cell.date
                            )}`;
                      return (
                        <button
                          key={cell.date}
                          type="button"
                          role="gridcell"
                          aria-label={label}
                          className={`zd-prof-cell level-${cell.level}${
                            isFuture ? ' is-future' : ''
                          }`}
                          onMouseEnter={(e) => !isFuture && showTooltip(e, cell)}
                          onMouseLeave={hideTooltip}
                          onFocus={(e) => !isFuture && showTooltip(e, cell)}
                          onBlur={hideTooltip}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="zd-prof-heatmap-foot">
          <span>
            {stats.activeDays} active {stats.activeDays === 1 ? 'day' : 'days'} in the last 52 weeks
          </span>
          <div className="zd-prof-legend" aria-label="Activity intensity legend">
            <span>Less</span>
            <span className="zd-prof-legend-swatch zd-prof-cell level-0" />
            <span className="zd-prof-legend-swatch zd-prof-cell level-1" />
            <span className="zd-prof-legend-swatch zd-prof-cell level-2" />
            <span className="zd-prof-legend-swatch zd-prof-cell level-3" />
            <span className="zd-prof-legend-swatch zd-prof-cell level-4" />
            <span>More</span>
          </div>
        </div>
      </div>

      {/* 8-Pillar Breakdown Bars */}
      <div className="zd-prof-pillars-grid">
        {stats.pillarBreakdown.map((pillar) => (
          <div key={pillar.key} className="zd-prof-pillar-item">
            <div className="zd-prof-pillar-meta">
              <span className="zd-prof-pillar-name">
                <span className="zd-prof-pillar-num">{pillar.number}</span>
                <span>{pillar.name}</span>
              </span>
              <span className="zd-prof-pillar-count">{pillar.count}</span>
            </div>
            <div className="zd-prof-bar-track" aria-hidden="true">
              <div
                className="zd-prof-bar-fill"
                style={{ width: `${pillar.percent}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {tooltip && (
        <div
          className="zd-prof-tooltip"
          style={{ left: tooltip.x, top: tooltip.y }}
          role="tooltip"
        >
          <strong>
            {tooltip.cell.count} {tooltip.cell.count === 1 ? 'action' : 'actions'}
          </strong>
          {' · '}
          {formatTooltipDate(tooltip.cell.date)}
          {tooltip.cell.pillars.length > 0 ? ` · ${tooltip.cell.pillars.join(', ')}` : ''}
        </div>
      )}
    </section>
  );
}
