'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  Loader2,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityEventSubmission,
  CommunityVerifiedBadge,
  EventType,
} from '../types';

interface ArenaStudioProps {
  events: CommunityEvent[];
  verifiedBadges: CommunityVerifiedBadge[];
  currentUserId: string;
  onEventCreated: (event: CommunityEvent) => void;
  onSubmissionUpserted: (eventId: string, submission: CommunityEventSubmission) => void;
  onBadgeMinted: (badge: CommunityVerifiedBadge) => void;
}

type ArenaFilter = 'all' | EventType;

const EVENT_TYPE_META: Record<
  EventType,
  { label: string; shortLabel: string; pillClass: string }
> = {
  hackathon: {
    label: 'Hackathon',
    shortLabel: 'Hackathons',
    pillClass: 'zd-comm-pill--emerald',
  },
  innovation_challenge: {
    label: 'Innovation Challenge',
    shortLabel: 'Innovation Challenges',
    pillClass: 'zd-comm-pill--blue',
  },
  club_event: {
    label: 'Club Event',
    shortLabel: 'Events',
    pillClass: 'zd-comm-pill--emerald',
  },
};

function getScheduleStatus(startsAt: string, endsAt: string): {
  label: string;
  toneClass: string;
  isEnded: boolean;
} {
  const now = Date.now();
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();

  if (Number.isNaN(start) || Number.isNaN(end)) {
    return { label: 'Active', toneClass: 'zd-comm-pill--emerald', isEnded: false };
  }

  if (now < start) {
    const diffHours = Math.max(1, Math.ceil((start - now) / (1000 * 60 * 60)));
    const text =
      diffHours >= 24
        ? `Starts in ${Math.ceil(diffHours / 24)}d`
        : `Starts in ${diffHours}h`;
    return { label: text, toneClass: 'zd-comm-pill--blue', isEnded: false };
  }

  if (now <= end) {
    const diffHours = Math.max(1, Math.ceil((end - now) / (1000 * 60 * 60)));
    const text =
      diffHours >= 24
        ? `Live Â· ${Math.ceil(diffHours / 24)}d left`
        : `Live Â· ${diffHours}h left`;
    return { label: text, toneClass: 'zd-comm-pill--emerald', isEnded: false };
  }

  return { label: 'Ended', toneClass: '', isEnded: true };
}

function formatDateRange(startsAt: string, endsAt: string): string {
  try {
    const s = new Date(startsAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    const e = new Date(endsAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    return `${s} â€“ ${e}`;
  } catch {
    return 'Scheduled';
  }
}

export function ArenaStudio({
  events,
  verifiedBadges,
  currentUserId,
  onEventCreated,
  onSubmissionUpserted,
  onBadgeMinted,
}: ArenaStudioProps) {
  const [filter, setFilter] = useState<ArenaFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Host Event modal state
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [hostSubmitting, setHostSubmitting] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState<EventType>('innovation_challenge');
  const [evBrief, setEvBrief] = useState('');
  const [evTags, setEvTags] = useState('Next.js, AI, Supabase');
  const [evBadgeSlug, setEvBadgeSlug] = useState('');
  const [evStartsAt, setEvStartsAt] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [evEndsAt, setEvEndsAt] = useState(() =>
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
  );

  // Submit Solution Drawer state
  const [activeEvent, setActiveEvent] = useState<CommunityEvent | null>(null);
  const [subSubmitting, setSubSubmitting] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [subTeamName, setSubTeamName] = useState('');
  const [subRepoUrl, setSubRepoUrl] = useState('');
  const [subDemoUrl, setSubDemoUrl] = useState('');
  const [subNotes, setSubNotes] = useState('');

  // Verification state
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyFeedback, setVerifyFeedback] = useState<{
    eventId: string;
    message: string;
    isError?: boolean;
  } | null>(null);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (filter !== 'all' && ev.event_type !== filter) return false;
      if (!q) return true;
      const haystack = [
        ev.title,
        ev.problem_brief_md,
        ev.badge_reward_slug ?? '',
        ...ev.tech_tags,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [events, filter, searchQuery]);

  const openSubmitDrawer = (ev: CommunityEvent) => {
    setActiveEvent(ev);
    setSubError(null);
    setSubTeamName(ev.user_submission?.team_name ?? '');
    setSubRepoUrl(ev.user_submission?.repo_url ?? '');
    setSubDemoUrl(ev.user_submission?.demo_url ?? '');
    setSubNotes(ev.user_submission?.notes_md ?? '');
  };

  const handleHostEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setHostSubmitting(true);
    setHostError(null);

    try {
      const tagsArr = evTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 15);

      const startsIso = new Date(evStartsAt).toISOString();
      const endsIso = new Date(evEndsAt).toISOString();

      if (new Date(endsIso) <= new Date(startsIso)) {
        setHostError('End date/time must be after start date/time.');
        setHostSubmitting(false);
        return;
      }

      const res = await fetch('/api/community/arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_event',
          title: evTitle.trim(),
          event_type: evType,
          problem_brief_md: evBrief.trim(),
          tech_tags: tagsArr,
          starts_at: startsIso,
          ends_at: endsIso,
          badge_reward_slug: evBadgeSlug.trim() || null,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        event?: Record<string, unknown>;
        error?: string;
        details?: string[];
      };

      if (!res.ok || !json.event) {
        setHostError(json.details?.[0] || json.error || 'Failed to publish event.');
        return;
      }

      const row = json.event;
      const created: CommunityEvent = {
        id: String(row.id),
        host_id: String(row.host_id ?? currentUserId),
        title: String(row.title),
        event_type: (row.event_type as EventType) ?? evType,
        problem_brief_md: String(row.problem_brief_md ?? evBrief),
        tech_tags: Array.isArray(row.tech_tags) ? row.tech_tags.map(String) : tagsArr,
        starts_at: String(row.starts_at ?? startsIso),
        ends_at: String(row.ends_at ?? endsIso),
        badge_reward_slug: (row.badge_reward_slug as string | null) ?? null,
        status: 'active',
        created_at: String(row.created_at ?? new Date().toISOString()),
        host: {
          id: currentUserId,
          username: 'you',
          full_name: 'You (Host)',
          avatar_url: null,
          member_number: null,
          role: 'member',
        },
        submissions_count: 0,
        participants_count: 0,
        user_submission: null,
      };

      onEventCreated(created);
      setEvTitle('');
      setEvBrief('');
      setEvBadgeSlug('');
      setHostModalOpen(false);
    } catch {
      setHostError('Network error creating event.');
    } finally {
      setHostSubmitting(false);
    }
  };

  const handleSubmitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEvent) return;
    setSubSubmitting(true);
    setSubError(null);

    try {
      const res = await fetch('/api/community/arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_entry',
          event_id: activeEvent.id,
          team_name: subTeamName.trim() || null,
          repo_url: subRepoUrl.trim(),
          demo_url: subDemoUrl.trim() || null,
          notes_md: subNotes.trim() || null,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        submission?: CommunityEventSubmission;
        error?: string;
        details?: string[];
      };

      if (!res.ok || !json.submission) {
        setSubError(json.details?.[0] || json.error || 'Failed to submit solution.');
        return;
      }

      onSubmissionUpserted(activeEvent.id, json.submission);
      setActiveEvent(null);
    } catch {
      setSubError('Network error submitting solution.');
    } finally {
      setSubSubmitting(false);
    }
  };

  const handleVerifySubmission = async (
    event: CommunityEvent,
    submission: CommunityEventSubmission
  ) => {
    setVerifyingId(submission.id);
    setVerifyFeedback(null);

    try {
      const res = await fetch('/api/community/badges/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submission_id: submission.id,
          use_ai_rubric: true,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        verified?: boolean;
        score?: number;
        badge?: CommunityVerifiedBadge | null;
        already_had_badge?: boolean;
        error?: string;
      };

      if (!res.ok || !json.verified) {
        setVerifyFeedback({
          eventId: event.id,
          message: json.error || 'Verification failed.',
          isError: true,
        });
        return;
      }

      onSubmissionUpserted(event.id, {
        ...submission,
        verified: true,
        status: 'verified',
        score: json.score ?? submission.score,
      });

      if (json.badge) {
        onBadgeMinted(json.badge);
      }

      setVerifyFeedback({
        eventId: event.id,
        message: json.badge
          ? `Verified (${json.score ?? 80}/100) Â· Minted "${json.badge.name}" badge!`
          : `Verified (${json.score ?? 80}/100)!`,
      });
    } catch {
      setVerifyFeedback({
        eventId: event.id,
        message: 'Network error verifying submission.',
        isError: true,
      });
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="zd-comm-column" style={{ gap: 18 }}>
      {/* Verified Skill Badges Strip */}
      <section className="zd-comm-card" aria-label="Verified Skill Badges">
        <div className="zd-comm-section-head" style={{ flexWrap: 'wrap' }}>
          <h2 className="zd-comm-section-title">
            <ShieldCheck size={16} color="#ff7a46" />
            <span>Your Verified Skill Badges ({verifiedBadges.length})</span>
          </h2>
          <Link href="/dashboard/profile" className="zd-comm-btn zd-comm-btn--sm">
            <Award size={13} />
            <span>View on 3D Member ID</span>
            <ExternalLink size={12} />
          </Link>
        </div>

        {verifiedBadges.length === 0 ? (
          <div className="zd-comm-empty" style={{ padding: '18px 16px' }}>
            No verified skill badges minted yet. Submit a solution to an active hackathon or challenge below and run verification to mint your first badge onto your 3D Member ID Card.
          </div>
        ) : (
          <div className="zd-comm-badges-strip">
            {verifiedBadges.map((badge) => (
              <div key={badge.id} className="zd-comm-badge-tile">
                <div className="zd-comm-badge-tile-head">
                  <span className="zd-comm-badge-orb">
                    <Award size={15} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      className="zd-comm-author-name"
                      style={{ fontSize: '0.82rem' }}
                      title={badge.name}
                    >
                      {badge.name}
                    </div>
                    <div className="zd-comm-author-sub">
                      {badge.event_title || badge.slug}
                    </div>
                  </div>
                </div>
                {badge.description && (
                  <p className="zd-comm-card-body" style={{ fontSize: '0.73rem' }}>
                    {badge.description}
                  </p>
                )}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginTop: 2,
                  }}
                >
                  <span className="zd-comm-pill zd-comm-pill--emerald">
                    <CheckCircle2 size={11} />
                    <span>Verified Proof</span>
                  </span>
                  <Link
                    href="/dashboard/profile"
                    style={{
                      fontSize: '0.71rem',
                      color: 'var(--comm-accent-text, #a7f3d0)',
                      textDecoration: 'none',
                      fontWeight: 620,
                    }}
                  >
                    ID Card â†’
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Toolbar: Filter Chips + Search + Host Event CTA */}
      <div className="zd-comm-toolbar">
        <div className="zd-comm-filters" role="tablist" aria-label="Filter arena events">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'hackathon', label: 'Hackathons' },
              { key: 'innovation_challenge', label: 'Innovation Challenges' },
              { key: 'club_event', label: 'Events' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              className={`zd-comm-chip ${filter === item.key ? 'is-active' : ''}`}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="zd-comm-actions">
          <label className="zd-comm-search">
            <Search size={14} color="rgba(148, 163, 184, 0.7)" />
            <input
              type="search"
              placeholder="Search challenges, tags, badges..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
            onClick={() => {
              setHostError(null);
              setHostModalOpen(true);
            }}
          >
            <Plus size={14} />
            <span>Host Event / Challenge</span>
          </button>
        </div>
      </div>

      {/* Filterable Arena Grid */}
      {filteredEvents.length === 0 ? (
        <div className="zd-comm-empty">
          No active hackathons, challenges, or events match your filter yet. Host the first ZEVRA Arena challenge to get builders shipping!
        </div>
      ) : (
        <section className="zd-comm-arena-grid" aria-label="Arena events and challenges">
          {filteredEvents.map((ev) => {
            const typeMeta = EVENT_TYPE_META[ev.event_type] ?? EVENT_TYPE_META.club_event;
            const schedule = getScheduleStatus(ev.starts_at, ev.ends_at);
            const sub = ev.user_submission;
            const feedback = verifyFeedback?.eventId === ev.id ? verifyFeedback : null;

            return (
              <article key={ev.id} className="zd-comm-card">
                <div className="zd-comm-card-top">
                  <div className="zd-comm-pill-row">
                    <span className={`zd-comm-pill ${typeMeta.pillClass}`}>
                      <Trophy size={11} />
                      <span>{typeMeta.label}</span>
                    </span>
                    <span className={`zd-comm-pill ${schedule.toneClass}`}>
                      <Clock size={11} />
                      <span>{schedule.label}</span>
                    </span>
                  </div>

                  {ev.badge_reward_slug && (
                    <span className="zd-comm-pill zd-comm-pill--emerald">
                      <Award size={11} />
                      <span>{ev.badge_reward_slug}</span>
                    </span>
                  )}
                </div>

                <h3 className="zd-comm-card-title">{ev.title}</h3>
                <p className="zd-comm-card-body">{ev.problem_brief_md}</p>

                {ev.tech_tags.length > 0 && (
                  <div className="zd-comm-tags">
                    {ev.tech_tags.map((tag) => (
                      <span key={tag} className="zd-comm-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div
                  className="zd-comm-pill-row"
                  style={{ fontSize: '0.73rem', color: 'rgba(148, 163, 184, 0.88)' }}
                >
                  <span className="zd-comm-pill">
                    <Calendar size={11} />
                    <span>{formatDateRange(ev.starts_at, ev.ends_at)}</span>
                  </span>
                  <span className="zd-comm-pill">
                    <Users size={11} />
                    <span>
                      {ev.submissions_count}{' '}
                      {ev.submissions_count === 1 ? 'submission' : 'submissions'}
                    </span>
                  </span>
                  <span className="zd-comm-author-sub">
                    Hosted by {ev.host.full_name}
                  </span>
                </div>

                {feedback && (
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.76rem',
                      color: feedback.isError ? '#fca5a5' : '#86efac',
                    }}
                  >
                    {feedback.message}
                  </p>
                )}

                <div className="zd-comm-card-foot">
                  {sub ? (
                    <div className="zd-comm-pill-row">
                      {sub.verified ? (
                        <span className="zd-comm-pill zd-comm-pill--emerald">
                          <CheckCircle2 size={11} />
                          <span>
                            Verified{sub.score != null ? ` Â· ${sub.score}/100` : ''}
                          </span>
                        </span>
                      ) : (
                        <span className="zd-comm-pill zd-comm-pill--blue">
                          <GitBranch size={11} />
                          <span>Submitted</span>
                        </span>
                      )}
                      {sub.team_name && (
                        <span className="zd-comm-author-sub">Squad: {sub.team_name}</span>
                      )}
                    </div>
                  ) : (
                    <span className="zd-comm-author-sub">
                      {schedule.isEnded ? 'Submissions closed' : 'Open for repo submissions'}
                    </span>
                  )}

                  <div className="zd-comm-actions">
                    {sub && !sub.verified && (
                      <button
                        type="button"
                        className="zd-comm-btn zd-comm-btn--sm"
                        disabled={verifyingId === sub.id}
                        onClick={() => handleVerifySubmission(ev, sub)}
                      >
                        {verifyingId === sub.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Sparkles size={12} />
                        )}
                        <span>
                          {verifyingId === sub.id ? 'Verifying...' : 'Verify & Mint Badge'}
                        </span>
                      </button>
                    )}

                    {!schedule.isEnded && (
                      <button
                        type="button"
                        className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                        onClick={() => openSubmitDrawer(ev)}
                      >
                        <Rocket size={12} />
                        <span>{sub ? 'Update Entry' : 'Submit Solution'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Host Event / Challenge Modal */}
      {hostModalOpen && (
        <div className="zd-comm-modal-backdrop" role="dialog" aria-modal="true">
          <form className="zd-comm-modal" onSubmit={handleHostEvent}>
            <div className="zd-comm-card-top">
              <div>
                <p className="zd-comm-eyebrow">ZEVRA Arena</p>
                <h2 className="zd-comm-card-title">Host Event, Hackathon, or Challenge</h2>
              </div>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--sm"
                onClick={() => setHostModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={14} />
              </button>
            </div>

            <div className="zd-comm-review-grid">
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="ev-type">
                  Event Format
                </label>
                <select
                  id="ev-type"
                  className="zd-comm-select"
                  value={evType}
                  onChange={(e) => setEvType(e.target.value as EventType)}
                >
                  <option value="innovation_challenge">Innovation Challenge</option>
                  <option value="hackathon">Hackathon</option>
                  <option value="club_event">Club Event / Workshop</option>
                </select>
              </div>
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="ev-badge">
                  Reward Badge Slug (optional)
                </label>
                <input
                  id="ev-badge"
                  placeholder="e.g. rag-architect-s26"
                  maxLength={60}
                  className="zd-comm-input"
                  value={evBadgeSlug}
                  onChange={(e) => setEvBadgeSlug(e.target.value)}
                />
              </div>
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="ev-title">
                Title
              </label>
              <input
                id="ev-title"
                required
                minLength={3}
                maxLength={140}
                placeholder="e.g. 48-Hour Agentic RAG Sprint"
                className="zd-comm-input"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="ev-brief">
                Problem Brief &amp; Judging Rubric
              </label>
              <textarea
                id="ev-brief"
                rows={4}
                required
                minLength={10}
                placeholder="Describe the challenge prompt, deliverable requirements, and what earns a verified skill badge..."
                className="zd-comm-textarea"
                value={evBrief}
                onChange={(e) => setEvBrief(e.target.value)}
              />
            </div>

            <div className="zd-comm-review-grid">
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="ev-start">
                  Starts At
                </label>
                <input
                  id="ev-start"
                  type="datetime-local"
                  required
                  className="zd-comm-input"
                  value={evStartsAt}
                  onChange={(e) => setEvStartsAt(e.target.value)}
                />
              </div>
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="ev-end">
                  Ends At
                </label>
                <input
                  id="ev-end"
                  type="datetime-local"
                  required
                  className="zd-comm-input"
                  value={evEndsAt}
                  onChange={(e) => setEvEndsAt(e.target.value)}
                />
              </div>
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="ev-tags">
                Tech Tags (comma-separated)
              </label>
              <input
                id="ev-tags"
                className="zd-comm-input"
                value={evTags}
                onChange={(e) => setEvTags(e.target.value)}
              />
            </div>

            {hostError && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{hostError}</p>
            )}

            <div className="zd-comm-card-foot">
              <span className="zd-comm-author-sub">Mints Proof-of-Work to Pillar 08</span>
              <div className="zd-comm-actions">
                <button
                  type="button"
                  className="zd-comm-btn zd-comm-btn--sm"
                  onClick={() => setHostModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={hostSubmitting}
                  className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                >
                  {hostSubmitting ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Trophy size={13} />
                  )}
                  <span>{hostSubmitting ? 'Publishing...' : 'Publish to Arena'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Submit Solution Drawer */}
      {activeEvent && (
        <div className="zd-comm-drawer-backdrop" role="dialog" aria-modal="true">
          <form className="zd-comm-drawer" onSubmit={handleSubmitEntry}>
            <div className="zd-comm-card-top">
              <div>
                <p className="zd-comm-eyebrow">Arena Submission</p>
                <h2 className="zd-comm-card-title">{activeEvent.title}</h2>
              </div>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--sm"
                onClick={() => setActiveEvent(null)}
                aria-label="Close drawer"
              >
                <X size={14} />
              </button>
            </div>

            <p className="zd-comm-card-body" style={{ fontSize: '0.78rem' }}>
              {activeEvent.problem_brief_md}
            </p>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="sub-repo">
                GitHub Repository URL *
              </label>
              <input
                id="sub-repo"
                type="url"
                required
                placeholder="https://github.com/username/solution-repo"
                className="zd-comm-input"
                value={subRepoUrl}
                onChange={(e) => setSubRepoUrl(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="sub-demo">
                Live Demo URL (optional)
              </label>
              <input
                id="sub-demo"
                type="url"
                placeholder="https://my-demo.vercel.app"
                className="zd-comm-input"
                value={subDemoUrl}
                onChange={(e) => setSubDemoUrl(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="sub-team">
                Squad / Team Name (optional)
              </label>
              <input
                id="sub-team"
                maxLength={80}
                placeholder="Leave blank for individual entry"
                className="zd-comm-input"
                value={subTeamName}
                onChange={(e) => setSubTeamName(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="sub-notes">
                Architecture &amp; Implementation Notes
              </label>
              <textarea
                id="sub-notes"
                rows={4}
                maxLength={4000}
                placeholder="Summarize your approach, benchmarks, or key design tradeoffs..."
                className="zd-comm-textarea"
                value={subNotes}
                onChange={(e) => setSubNotes(e.target.value)}
              />
            </div>

            {subError && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{subError}</p>
            )}

            <div className="zd-comm-card-foot" style={{ marginTop: 'auto' }}>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--sm"
                onClick={() => setActiveEvent(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={subSubmitting}
                className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
              >
                {subSubmitting ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Rocket size={13} />
                )}
                <span>{subSubmitting ? 'Submitting...' : 'Submit Solution'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

