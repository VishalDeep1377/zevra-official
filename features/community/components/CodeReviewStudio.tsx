'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  GitPullRequest,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { CommunityCodeReview, CommunityProject } from '../types';
import { AuthorBadge } from './AuthorBadge';

interface CodeReviewStudioProps {
  projects: CommunityProject[];
  reviews: CommunityCodeReview[];
  selectedProjectForReview: CommunityProject | null;
  onSelectProjectForReview: (project: CommunityProject | null) => void;
  onReviewCreated: (review: CommunityCodeReview) => void;
  /** Optional projectId from query params — auto-selects that project for review */
  initialProjectId?: string | null;
}

export function CodeReviewStudio({
  projects,
  reviews,
  selectedProjectForReview,
  onSelectProjectForReview,
  onReviewCreated,
  initialProjectId,
}: CodeReviewStudioProps) {
  // Auto-select project from URL query on first render
  if (!selectedProjectForReview && initialProjectId) {
    const found = projects.find((p) => p.id === initialProjectId) ?? null;
    if (found) onSelectProjectForReview(found);
  }
  const [archScore, setArchScore] = useState(8);
  const [securityNotes, setSecurityNotes] = useState('');
  const [performanceNotes, setPerformanceNotes] = useState('');
  const [actionableFix, setActionableFix] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const projectsSeekingReview = projects.filter((p) => p.looking_for_review);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectForReview) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/community/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: selectedProjectForReview.id,
          architecture_score: Number(archScore),
          security_notes: securityNotes.trim(),
          performance_notes: performanceNotes.trim(),
          actionable_fix_md: actionableFix.trim(),
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        review?: CommunityCodeReview;
        error?: string;
      };

      if (!res.ok || !json.review) {
        setErrorMsg(json.error || 'Failed to submit code review.');
        return;
      }

      onReviewCreated(json.review);
      setArchScore(8);
      setSecurityNotes('');
      setPerformanceNotes('');
      setActionableFix('');
      onSelectProjectForReview(null);
    } catch {
      setErrorMsg('Network error submitting code review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="zd-comm-column">
      {/* Projects Looking for Review */}
      <div className="zd-comm-section-head">
        <h2 className="zd-comm-section-title">
          <GitPullRequest size={16} color="#34d399" />
          <span>Open for Peer Code Review ({projectsSeekingReview.length})</span>
        </h2>
      </div>

      {projectsSeekingReview.length === 0 ? (
        <div className="zd-comm-empty">
          No projects are currently flagged for review. Ship a project with &ldquo;Looking for Review&rdquo; enabled or click Review Code on any showcase.
        </div>
      ) : (
        <div className="zd-comm-column">
          {projectsSeekingReview.map((proj) => (
            <article key={proj.id} className="zd-comm-card">
              <div className="zd-comm-card-top">
                <AuthorBadge author={proj.author} subtitle={`${proj.reviews_count} reviews`} />
                <div className="zd-comm-pill-row">
                  <span className="zd-comm-pill zd-comm-pill--emerald">{proj.difficulty}</span>
                  <a
                    href={proj.repo_url}
                    target="_blank"
                    rel="noreferrer"
                    className="zd-comm-btn zd-comm-btn--sm"
                  >
                    <span>Repo</span>
                    <ExternalLink size={12} />
                  </a>
                  <button
                    type="button"
                    className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                    onClick={() => onSelectProjectForReview(proj)}
                  >
                    <ShieldCheck size={13} />
                    <span>Write 4-Point Review</span>
                  </button>
                </div>
              </div>
              <div>
                <h3 className="zd-comm-card-title">{proj.title}</h3>
                <p className="zd-comm-card-tagline">{proj.tagline}</p>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Completed 4-Point Reviews */}
      <div className="zd-comm-section-head" style={{ marginTop: 8 }}>
        <h2 className="zd-comm-section-title">
          <CheckCircle2 size={16} color="#34d399" />
          <span>Completed Peer Code Reviews ({reviews.length})</span>
        </h2>
      </div>

      {reviews.length === 0 ? (
        <div className="zd-comm-empty">
          No structured code reviews submitted yet. Be the first to audit a member&apos;s repository!
        </div>
      ) : (
        <div className="zd-comm-column">
          {reviews.map((rev) => (
            <article key={rev.id} className="zd-comm-card">
              <div className="zd-comm-card-top">
                <AuthorBadge
                  author={rev.reviewer}
                  subtitle={new Date(rev.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                />
                <div className="zd-comm-pill-row">
                  <span className="zd-comm-pill zd-comm-pill--emerald">
                    Architecture: {rev.architecture_score}/10
                  </span>
                  {rev.project && (
                    <a
                      href={rev.project.repo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="zd-comm-pill"
                      style={{ textDecoration: 'none' }}
                    >
                      <span>{rev.project.title}</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </div>

              <div className="zd-comm-review-grid">
                <div className="zd-comm-review-block">
                  <span className="zd-comm-review-label">1. Architecture &amp; Modularity</span>
                  <p className="zd-comm-review-text">
                    Score: {rev.architecture_score}/10 â€” Verified peer structural audit.
                  </p>
                </div>
                <div className="zd-comm-review-block">
                  <span className="zd-comm-review-label">2. Security &amp; Auth</span>
                  <p className="zd-comm-review-text">{rev.security_notes}</p>
                </div>
                <div className="zd-comm-review-block">
                  <span className="zd-comm-review-label">3. Performance &amp; Latency</span>
                  <p className="zd-comm-review-text">{rev.performance_notes}</p>
                </div>
                <div className="zd-comm-review-block">
                  <span className="zd-comm-review-label">4. Actionable Refactor Fix</span>
                  <p className="zd-comm-review-text">{rev.actionable_fix_md}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* 4-Point Review Composer Modal */}
      {selectedProjectForReview && (
        <div className="zd-comm-modal-backdrop" role="dialog" aria-modal="true">
          <form className="zd-comm-modal" onSubmit={handleSubmit}>
            <div className="zd-comm-card-top">
              <div>
                <p className="zd-comm-eyebrow">4-Point Peer Code Review</p>
                <h3 className="zd-comm-card-title">{selectedProjectForReview.title}</h3>
              </div>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--sm"
                onClick={() => onSelectProjectForReview(null)}
                aria-label="Close code review modal"
              >
                <X size={14} />
              </button>
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="rev-arch-score">
                1. Architecture Score (1â€“10)
              </label>
              <input
                id="rev-arch-score"
                type="number"
                min={1}
                max={10}
                required
                className="zd-comm-input"
                value={archScore}
                onChange={(e) => setArchScore(Number(e.target.value))}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="rev-sec">
                2. Security &amp; Validation Notes
              </label>
              <textarea
                id="rev-sec"
                rows={2}
                required
                minLength={3}
                placeholder="Check input validation, auth boundaries, secrets handling..."
                className="zd-comm-textarea"
                value={securityNotes}
                onChange={(e) => setSecurityNotes(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="rev-perf">
                3. Performance &amp; Scalability Notes
              </label>
              <textarea
                id="rev-perf"
                rows={2}
                required
                minLength={3}
                placeholder="Analyze query efficiency, bundle size, caching, re-renders..."
                className="zd-comm-textarea"
                value={performanceNotes}
                onChange={(e) => setPerformanceNotes(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="rev-fix">
                4. Actionable Refactor Fix
              </label>
              <textarea
                id="rev-fix"
                rows={3}
                required
                minLength={3}
                placeholder="Concrete next refactor or PR improvement..."
                className="zd-comm-textarea"
                value={actionableFix}
                onChange={(e) => setActionableFix(e.target.value)}
              />
            </div>

            {errorMsg && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem' }}>{errorMsg}</p>
            )}

            <div className="zd-comm-card-foot">
              <span className="zd-comm-author-sub">
                Generates verifiable Proof-of-Work activity
              </span>
              <div className="zd-comm-actions">
                <button
                  type="button"
                  className="zd-comm-btn zd-comm-btn--sm"
                  onClick={() => onSelectProjectForReview(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                >
                  {submitting ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  <span>{submitting ? 'Submitting...' : 'Submit Review'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

