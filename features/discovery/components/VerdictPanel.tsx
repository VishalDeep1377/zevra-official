'use client';

import type { MouseEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  Bookmark,
  Check,
  ExternalLink,
  GitBranch,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { FinalDiscoveryReport } from '../agents/types';
import type { PricingTier } from '../types';

function formatTierLabel(tier: PricingTier): string {
  switch (tier) {
    case 'truly_free':
      return 'TRULY FREE';
    case 'open_source':
      return 'OPEN SOURCE';
    case 'freemium':
      return 'FREEMIUM · LIMITED';
    case 'free_trial_only':
      return 'TRIAL ONLY · EXCLUDED';
    case 'paid_only':
      return 'PAID ONLY';
  }
}

function handleSpotlightMove(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

interface VerdictPanelProps {
  report: FinalDiscoveryReport;
  bookmarkedSlugs: Set<string>;
  onToggleBookmark: (slug: string) => void;
  vaultStatus: 'idle' | 'saving' | 'saved';
  onSaveToVault: () => void;
}

export default function VerdictPanel({
  report,
  bookmarkedSlugs,
  onToggleBookmark,
  vaultStatus,
  onSaveToVault,
}: VerdictPanelProps) {
  const { taskUnderstanding } = report;

  return (
    <div className="zd-disc-verdict" style={{ marginTop: 18 }}>
      {report.degraded && (
        <div className="zd-disc-banner zd-disc-banner--warn zd-glass zd-disc-animate-in">
          <span>
            Gemini free-tier quota was temporarily busy — ZEVRA synthesized this report
            deterministically from the verified catalog without hallucination.
          </span>
        </div>
      )}

      {/* 1. Task Understanding Banner + Save to Vault */}
      <section
        className="zd-disc-card zd-glass zd-disc-spotlight zd-disc-animate-in"
        onMouseMove={handleSpotlightMove}
        aria-label="Task Understanding"
      >
        <div className="zd-disc-card-head">
          <div className="zd-disc-section-title">
            <Sparkles size={16} color="#38bdf8" />
            <span>Agent 01 · Task Understanding</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {vaultStatus === 'saved' ? (
              <Link
                href="/dashboard/vault?pillar=discovery"
                className="zd-disc-link-btn zd-disc-link-btn--primary"
                style={{ borderColor: 'rgba(16,185,129,0.45)', color: '#6ee7b7' }}
              >
                <Check size={14} />
                <span>Saved as Discovery · Open Vault</span>
              </Link>
            ) : (
              <button
                type="button"
                className="zd-disc-link-btn zd-disc-link-btn--primary"
                onClick={onSaveToVault}
                disabled={vaultStatus === 'saving'}
              >
                {vaultStatus === 'saving' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Archive size={14} />
                )}
                <span>
                  {vaultStatus === 'saving'
                    ? 'Saving to Vault...'
                    : 'Save Search to Knowledge Vault'}
                </span>
              </button>
            )}
          </div>
        </div>

        <p style={{ fontSize: '0.9rem', color: '#e2e8f0' }}>{taskUnderstanding.coreGoal}</p>

        <div className="zd-disc-chips">
          <span className="zd-disc-meta-chip">Policy: {taskUnderstanding.budgetPolicy}</span>
          {taskUnderstanding.excludeFreeTrials && (
            <span
              className="zd-disc-meta-chip"
              style={{ borderColor: 'rgba(16,185,129,0.4)', color: '#6ee7b7' }}
            >
              Zero Fake-Free Enforced
            </span>
          )}
          {taskUnderstanding.inputConstraints.fileType && (
            <span className="zd-disc-meta-chip">
              Input: {taskUnderstanding.inputConstraints.fileType.toUpperCase()}
            </span>
          )}
          {taskUnderstanding.inputConstraints.minPages && (
            <span className="zd-disc-meta-chip">
              Min Pages: {taskUnderstanding.inputConstraints.minPages}+
            </span>
          )}
          {taskUnderstanding.outputFormat && (
            <span className="zd-disc-meta-chip">Output: {taskUnderstanding.outputFormat}</span>
          )}
          {taskUnderstanding.taskSlugs.map((slug) => (
            <span key={slug} className="zd-disc-meta-chip">
              #{slug}
            </span>
          ))}
        </div>
      </section>

      {/* 2. Recommended 2-Step Free Workflow */}
      {report.recommendedWorkflow && (
        <section
          className="zd-disc-workflow-card zd-glass zd-disc-spotlight zd-disc-animate-in"
          style={{ animationDelay: '60ms' }}
          onMouseMove={handleSpotlightMove}
          aria-label="Recommended Free Workflow"
        >
          <div className="zd-disc-section-title">
            <GitBranch size={17} color="#38bdf8" />
            <span>{report.recommendedWorkflow.title}</span>
          </div>
          <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
            {report.recommendedWorkflow.description}
          </p>
          <div className="zd-disc-workflow-steps">
            {report.recommendedWorkflow.steps.map((step) => (
              <div
                key={step.stepOrder}
                className="zd-disc-workflow-step zd-disc-spotlight"
                onMouseMove={handleSpotlightMove}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <strong style={{ fontSize: '0.88rem', color: '#bae6fd' }}>
                    Step {step.stepOrder}: {step.itemName}
                  </strong>
                  <span className={`zd-disc-tier-badge zd-disc-tier--${step.pricingTier}`}>
                    {formatTierLabel(step.pricingTier)}
                  </span>
                </div>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#fde68a' }}>
                  {step.role}
                </span>
                <p style={{ fontSize: '0.82rem', color: '#e2e8f0', lineHeight: 1.45 }}>
                  {step.handoffNote}
                </p>
                <div className="zd-disc-card-actions">
                  <a
                    href={step.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="zd-disc-link-btn zd-disc-link-btn--primary"
                  >
                    <span>Open {step.itemName}</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Ranked Options Cards */}
      <section aria-label="Recommended Tools">
        <div className="zd-disc-section-title" style={{ marginBottom: 10 }}>
          <ShieldCheck size={17} color="#34d399" />
          <span>Verified Options ({report.recommendedOptions.length})</span>
        </div>
        <div className="zd-disc-cards-grid">
          {report.recommendedOptions.map((opt, idx) => {
            const isSaved = bookmarkedSlugs.has(opt.slug);
            return (
              <article
                key={opt.slug}
                className="zd-disc-card zd-glass zd-disc-spotlight zd-disc-animate-in"
                style={{ animationDelay: `${(idx + 2) * 45}ms` }}
                onMouseMove={handleSpotlightMove}
              >
                <div className="zd-disc-card-head">
                  <div>
                    <h3 className="zd-disc-card-title">{opt.name}</h3>
                    <div className="zd-disc-card-vendor">
                      {opt.vendor} · Match {opt.matchScore}%
                    </div>
                  </div>
                  <span className={`zd-disc-tier-badge zd-disc-tier--${opt.pricingTier}`}>
                    {formatTierLabel(opt.pricingTier)}
                  </span>
                </div>

                <p className="zd-disc-card-body">{opt.whyItFits}</p>

                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  Best for: <strong style={{ color: '#e2e8f0' }}>{opt.bestFor}</strong> ·{' '}
                  {opt.linkStatus === 'verified_reachable'
                    ? 'Official URL verified live'
                    : 'Verified catalog URL'}
                </div>

                <div className="zd-disc-card-actions">
                  <a
                    href={opt.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="zd-disc-link-btn zd-disc-link-btn--primary"
                  >
                    <span>Official Site</span>
                    <ExternalLink size={12} />
                  </a>
                  {opt.pricingUrl && (
                    <a
                      href={opt.pricingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="zd-disc-link-btn"
                    >
                      <span>Pricing</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                  <button
                    type="button"
                    className={`zd-disc-bookmark-btn ${isSaved ? 'is-saved' : ''}`}
                    onClick={() => onToggleBookmark(opt.slug)}
                  >
                    <Bookmark size={13} fill={isSaved ? 'currentColor' : 'none'} />
                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Free-Plan Restrictions Comparison Matrix */}
      {report.freePlanMatrix.length > 0 && (
        <section
          className="zd-disc-table-wrap zd-glass zd-disc-animate-in"
          style={{ animationDelay: '180ms' }}
          aria-label="Free-Plan Restrictions Matrix"
        >
          <div className="zd-disc-section-title" style={{ marginBottom: 12 }}>
            <span>Agent 04 · Free-Plan Restrictions Comparison</span>
          </div>
          <table className="zd-disc-table">
            <thead>
              <tr>
                <th>Tool</th>
                <th>Tier</th>
                <th>PDF / Size Cap</th>
                <th>Credits / Usage</th>
                <th>Watermark</th>
                <th>Card Required</th>
                <th>Exports</th>
              </tr>
            </thead>
            <tbody>
              {report.freePlanMatrix.map((row) => (
                <tr key={row.slug}>
                  <td>
                    <strong>{row.name}</strong>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{row.vendor}</div>
                  </td>
                  <td>
                    <span className={`zd-disc-tier-badge zd-disc-tier--${row.pricingTier}`}>
                      {formatTierLabel(row.pricingTier)}
                    </span>
                  </td>
                  <td>
                    {row.maxPdfPages !== null ? `${row.maxPdfPages} pages` : 'No page cap'}
                    {row.maxFileMb !== null ? ` · ${row.maxFileMb}MB` : ''}
                  </td>
                  <td>{row.creditsSummary}</td>
                  <td>{row.watermark ? 'Yes' : 'No'}</td>
                  <td>{row.requiresCreditCard ? 'Yes' : 'No'}</td>
                  <td>{row.exportFormats.join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* 5. Excluded Trial / Paid Tools Audit */}
      {report.rejectedAsNotFree.length > 0 && (
        <section
          className="zd-disc-rejected-box zd-glass zd-disc-animate-in"
          style={{ animationDelay: '220ms' }}
          aria-label="Excluded Not Truly Free Tools"
        >
          <div className="zd-disc-section-title" style={{ color: '#fca5a5' }}>
            <ShieldAlert size={17} />
            <span>Excluded: Trial Only / Not Truly Free ({report.rejectedAsNotFree.length})</span>
          </div>
          <ul className="zd-disc-list">
            {report.rejectedAsNotFree.map((rej) => (
              <li key={rej.slug}>
                <strong>{rej.name}</strong> ({rej.vendor}): {rej.reason}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 6. Honest Limitations Box (Agent 06 Critic) */}
      {report.limitations.length > 0 && (
        <section
          className="zd-disc-limits-box zd-glass zd-disc-animate-in"
          style={{ animationDelay: '260ms' }}
          aria-label="Honest Limitations"
        >
          <div className="zd-disc-section-title" style={{ color: '#fde68a' }}>
            <AlertTriangle size={17} />
            <span>Agent 06 · Honest Limitations &amp; Caveats</span>
          </div>
          <p style={{ fontSize: '0.85rem', color: '#fef3c7' }}>{report.overallHonestyNote}</p>
          <ul className="zd-disc-list">
            {report.limitations.map((lim) => (
              <li key={lim.slug}>
                <strong>{lim.name}:</strong> {lim.caveats.join(' · ')}
                {lim.workaround ? ` (Tip: ${lim.workaround})` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
