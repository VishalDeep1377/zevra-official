'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  CommunityCollabListing,
  CommunityCollabRequest,
  CommunityProject,
  MatchmakerMatch,
  MatchmakerMode,
} from '../types';
import { AuthorBadge } from './AuthorBadge';

interface SquadsCollabStudioProps {
  listings: CommunityCollabListing[];
  requests: CommunityCollabRequest[];
  projects: CommunityProject[];
  currentUserId: string;
  onListingCreated: (listing: CommunityCollabListing) => void;
  onListingUpdated: (listing: CommunityCollabListing) => void;
  onRequestCreated: (request: CommunityCollabRequest) => void;
  onRequestUpdated: (request: CommunityCollabRequest) => void;
}

export function SquadsCollabStudio({
  listings,
  requests,
  projects,
  currentUserId,
  onListingCreated,
  onListingUpdated,
  onRequestCreated,
  onRequestUpdated,
}: SquadsCollabStudioProps) {
  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'mine'>('open');
  const [skillFilter, setSkillFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Composer Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [rolesInput, setRolesInput] = useState('Frontend Engineer, AI/RAG Engineer');
  const [skillsInput, setSkillsInput] = useState('Next.js, TypeScript, Supabase');
  const [spotsTotal, setSpotsTotal] = useState(3);
  const [linkedProjectId, setLinkedProjectId] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Apply Drawer state
  const [applyTarget, setApplyTarget] = useState<{
    listing: CommunityCollabListing;
    aiScore?: number;
  } | null>(null);
  const [roleApplied, setRoleApplied] = useState('');
  const [pitchMd, setPitchMd] = useState('');
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  // Creator request response state
  const [respondingId, setRespondingId] = useState<string | null>(null);

  // AI Matchmaker state
  const [matchMode, setMatchMode] = useState<MatchmakerMode>('find_team');
  const [focusQuery, setFocusQuery] = useState('');
  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<MatchmakerMatch[] | null>(null);
  const [matchEngine, setMatchEngine] = useState<string | null>(null);

  const popularSkills = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of listings) {
      for (const s of l.required_skills) {
        counts.set(s, (counts.get(s) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([skill]) => skill);
  }, [listings]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((l) => {
      if (statusFilter === 'open' && l.status !== 'open') return false;
      if (statusFilter === 'mine' && l.creator_id !== currentUserId) return false;
      if (
        skillFilter !== 'all' &&
        !l.required_skills.some((s) => s.toLowerCase() === skillFilter.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        const hay = `${l.title} ${l.summary} ${l.roles_needed.join(' ')} ${l.required_skills.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [listings, statusFilter, skillFilter, searchQuery, currentUserId]);

  const requestsByListing = useMemo(() => {
    const map = new Map<string, CommunityCollabRequest[]>();
    for (const r of requests) {
      const arr = map.get(r.listing_id) ?? [];
      arr.push(r);
      map.set(r.listing_id, arr);
    }
    return map;
  }, [requests]);

  const myProjects = useMemo(
    () => projects.filter((p) => p.author_id === currentUserId),
    [projects, currentUserId]
  );

  const openApplyDrawer = (listing: CommunityCollabListing, aiScore?: number) => {
    setApplyTarget({ listing, aiScore });
    setRoleApplied(listing.roles_needed[0] || 'Core Contributor');
    setPitchMd('');
    setApplyError(null);
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const roles = rolesInput
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);
      const skills = skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/community/collab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          summary: summary.trim(),
          project_id: linkedProjectId || null,
          roles_needed: roles,
          required_skills: skills,
          spots_total: Number(spotsTotal),
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        listing?: CommunityCollabListing;
        error?: string;
        details?: string[];
      };

      if (!res.ok || !json.listing) {
        setCreateError(json.details?.[0] || json.error || 'Failed to post squad listing.');
        return;
      }

      onListingCreated(json.listing);
      setTitle('');
      setSummary('');
      setLinkedProjectId('');
      setShowCreateModal(false);
    } catch {
      setCreateError('Network error posting squad listing.');
    } finally {
      setCreating(false);
    }
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    setApplying(true);
    setApplyError(null);

    try {
      const res = await fetch('/api/community/collab', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'apply',
          listing_id: applyTarget.listing.id,
          role_applied: roleApplied.trim(),
          pitch_md: pitchMd.trim(),
          ai_match_score: applyTarget.aiScore ?? null,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        request?: CommunityCollabRequest;
        error?: string;
        details?: string[];
      };

      if (!res.ok || !json.request) {
        setApplyError(json.details?.[0] || json.error || 'Failed to submit application.');
        return;
      }

      onRequestCreated(json.request);
      onListingUpdated({
        ...applyTarget.listing,
        applicants_count: applyTarget.listing.applicants_count + 1,
        user_request: json.request,
      });
      setApplyTarget(null);
    } catch {
      setApplyError('Network error submitting application.');
    } finally {
      setApplying(false);
    }
  };

  const handleRespondApplicant = async (
    listing: CommunityCollabListing,
    requestId: string,
    decision: 'accepted' | 'declined'
  ) => {
    setRespondingId(requestId);
    try {
      const res = await fetch('/api/community/collab', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'respond',
          request_id: requestId,
          decision,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        request?: CommunityCollabRequest;
        listing?: { spots_filled: number; status: CommunityCollabListing['status'] };
      };

      if (!res.ok || !json.request) return;

      onRequestUpdated(json.request);
      if (json.listing) {
        onListingUpdated({
          ...listing,
          spots_filled: json.listing.spots_filled,
          status: json.listing.status,
        });
      }
    } finally {
      setRespondingId(null);
    }
  };

  const handleRunMatchmaker = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setMatching(true);
    setMatchError(null);
    try {
      const res = await fetch('/api/community/matchmaker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: matchMode,
          focusQuery: focusQuery.trim() || undefined,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        matches?: MatchmakerMatch[];
        engine?: string;
        error?: string;
      };

      if (!res.ok || !json.matches) {
        setMatchError(json.error || 'Failed to run AI Matchmaker.');
        return;
      }

      setMatches(json.matches);
      setMatchEngine(json.engine ?? 'gemini-flash');
    } catch {
      setMatchError('Network error running AI Matchmaker.');
    } finally {
      setMatching(false);
    }
  };

  return (
    <div className="zd-comm-column">
      {/* Toolbar */}
      <div className="zd-comm-toolbar">
        <div className="zd-comm-filters">
          <button
            type="button"
            className={`zd-comm-chip ${statusFilter === 'open' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('open')}
          >
            Open Squads
          </button>
          <button
            type="button"
            className={`zd-comm-chip ${statusFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            All Listings
          </button>
          <button
            type="button"
            className={`zd-comm-chip ${statusFilter === 'mine' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('mine')}
          >
            My Squads
          </button>
          {popularSkills.map((skill) => (
            <button
              key={skill}
              type="button"
              className={`zd-comm-chip ${skillFilter === skill ? 'is-active' : ''}`}
              onClick={() => setSkillFilter((prev) => (prev === skill ? 'all' : skill))}
            >
              {skill}
            </button>
          ))}
        </div>

        <div className="zd-comm-actions">
          <div className="zd-comm-search">
            <Search size={13} color="rgba(148,163,184,0.75)" />
            <input
              type="text"
              placeholder="Filter roles or skills..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
            onClick={() => {
              setCreateError(null);
              setShowCreateModal(true);
            }}
          >
            <Plus size={13} />
            <span>Post Squad Listing</span>
          </button>
        </div>
      </div>

      {/* Split Layout: Open Collaboration Board + AI Matchmaker */}
      <div className="zd-comm-split-grid">
        {/* Left: Open Collaboration Board */}
        <div className="zd-comm-column">
          <div className="zd-comm-section-head">
            <h2 className="zd-comm-section-title">
              <Users size={16} color="#34d399" />
              <span>Open Collaboration Board ({filteredListings.length})</span>
            </h2>
          </div>

          {filteredListings.length === 0 ? (
            <div className="zd-comm-empty">
              No squad listings match your current filter. Post a Squad Listing to recruit builders!
            </div>
          ) : (
            filteredListings.map((listing) => {
              const isCreator = listing.creator_id === currentUserId;
              const listingReqs = requestsByListing.get(listing.id) ?? [];
              const userReq =
                listing.user_request ??
                listingReqs.find((r) => r.applicant_id === currentUserId) ??
                null;
              const spotsLeft = Math.max(0, listing.spots_total - listing.spots_filled);

              return (
                <article key={listing.id} className="zd-comm-card">
                  <div className="zd-comm-card-top">
                    <AuthorBadge
                      author={listing.creator}
                      subtitle={`${listing.applicants_count} applicants`}
                    />
                    <div className="zd-comm-pill-row">
                      <span
                        className={`zd-comm-pill ${
                          listing.status === 'open'
                            ? 'zd-comm-pill--emerald'
                            : 'zd-comm-pill--emerald'
                        }`}
                      >
                        {listing.spots_filled}/{listing.spots_total} filled · {listing.status}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="zd-comm-card-title">{listing.title}</h3>
                    <p className="zd-comm-card-tagline" style={{ marginTop: 4 }}>
                      {listing.summary}
                    </p>
                  </div>

                  <div className="zd-comm-tags">
                    {listing.roles_needed.map((role) => (
                      <span key={role} className="zd-comm-pill zd-comm-pill--emerald">
                        {role}
                      </span>
                    ))}
                    {listing.required_skills.map((skill) => (
                      <span key={skill} className="zd-comm-tag">
                        {skill}
                      </span>
                    ))}
                  </div>

                  {/* Creator Applicant Management */}
                  {isCreator && listingReqs.length > 0 && (
                    <div className="zd-comm-replies-box">
                      <span className="zd-comm-review-label">
                        Incoming Applications ({listingReqs.length})
                      </span>
                      {listingReqs.map((req) => (
                        <div key={req.id} className="zd-comm-reply-item">
                          <div className="zd-comm-card-top">
                            <AuthorBadge
                              author={req.applicant}
                              subtitle={`Applied for ${req.role_applied}`}
                            />
                            <div className="zd-comm-pill-row">
                              {req.ai_match_score !== null && (
                                <span className="zd-comm-pill zd-comm-pill--blue">
                                  {req.ai_match_score}% AI Match
                                </span>
                              )}
                              <span
                                className={`zd-comm-pill ${
                                  req.status === 'accepted'
                                    ? 'zd-comm-pill--emerald'
                                    : req.status === 'declined'
                                      ? 'zd-comm-pill--emerald'
                                      : ''
                                }`}
                              >
                                {req.status}
                              </span>
                            </div>
                          </div>
                          <p className="zd-comm-card-body">{req.pitch_md}</p>
                          {req.status === 'pending' && (
                            <div className="zd-comm-actions">
                              <button
                                type="button"
                                disabled={respondingId === req.id}
                                className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                                onClick={() =>
                                  handleRespondApplicant(listing, req.id, 'accepted')
                                }
                              >
                                <CheckCircle2 size={12} />
                                <span>Accept</span>
                              </button>
                              <button
                                type="button"
                                disabled={respondingId === req.id}
                                className="zd-comm-btn zd-comm-btn--sm"
                                onClick={() =>
                                  handleRespondApplicant(listing, req.id, 'declined')
                                }
                              >
                                <XCircle size={12} />
                                <span>Decline</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="zd-comm-card-foot">
                    <span className="zd-comm-author-sub">
                      {spotsLeft > 0
                        ? `${spotsLeft} open spot${spotsLeft === 1 ? '' : 's'} remaining`
                        : 'Squad roster full'}
                    </span>
                    <div className="zd-comm-actions">
                      {isCreator ? (
                        <span className="zd-comm-pill zd-comm-pill--blue">Your Squad</span>
                      ) : userReq ? (
                        <span
                          className={`zd-comm-pill ${
                            userReq.status === 'accepted'
                              ? 'zd-comm-pill--emerald'
                              : 'zd-comm-pill--emerald'
                          }`}
                        >
                          <UserCheck size={12} />
                          <span>
                            Applied ({userReq.role_applied}) · {userReq.status}
                          </span>
                        </span>
                      ) : listing.status === 'open' ? (
                        <button
                          type="button"
                          className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                          onClick={() => openApplyDrawer(listing)}
                        >
                          <Sparkles size={12} />
                          <span>Apply for Role</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Right: AI Matchmaker Panel */}
        <aside className="zd-comm-column">
          <div className="zd-comm-card" style={{ borderColor: 'var(--comm-accent-border, rgba(52, 211, 153, 0.34))' }}>
            <div className="zd-comm-card-top">
              <div>
                <p className="zd-comm-eyebrow">Smart Team Matching</p>
                <h2 className="zd-comm-card-title">AI Matchmaker</h2>
              </div>
              <div className="zd-comm-segmented zd-comm-segmented--compact" role="tablist" aria-label="Matchmaker mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={matchMode === 'find_team'}
                  className={`zd-comm-segmented-btn ${
                    matchMode === 'find_team' ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    setMatchMode('find_team');
                    setMatches(null);
                  }}
                >
                  Find Your Team
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={matchMode === 'find_project'}
                  className={`zd-comm-segmented-btn ${
                    matchMode === 'find_project' ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    setMatchMode('find_project');
                    setMatches(null);
                  }}
                >
                  Project Matchmaker
                </button>
              </div>
            </div>

            <p className="zd-comm-card-tagline">
              {matchMode === 'find_team'
                ? 'Compares your Builder Profile & shipped stack against open squad listings.'
                : 'Matches your current skill level against open community repositories to contribute or learn.'}
            </p>

            <form onSubmit={handleRunMatchmaker} className="zd-comm-column" style={{ gap: 8 }}>
              <input
                type="text"
                className="zd-comm-input"
                placeholder="Optional focus (e.g. Next.js, RAG, Rust, UI/UX)..."
                value={focusQuery}
                onChange={(e) => setFocusQuery(e.target.value)}
              />
              <button
                type="submit"
                disabled={matching}
                className="zd-comm-btn zd-comm-btn--primary"
                style={{ justifyContent: 'center' }}
              >
                {matching ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>
                  {matching
                    ? 'Scoring Compatibility...'
                    : matchMode === 'find_team'
                      ? 'Find Best Squads'
                      : 'Match Projects'}
                </span>
              </button>
            </form>

            {matchError && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{matchError}</p>
            )}

            {matches !== null && (
              <div className="zd-comm-column" style={{ marginTop: 4 }}>
                <div className="zd-comm-card-top">
                  <span className="zd-comm-review-label">
                    Top Recommendations ({matches.length})
                  </span>
                  {matchEngine && (
                    <span className="zd-comm-pill zd-comm-pill--blue">
                      {matchEngine === 'gemini-flash' ? 'Gemini Flash' : 'Skill Overlap'}
                    </span>
                  )}
                </div>

                {matches.length === 0 ? (
                  <div className="zd-comm-empty">
                    No open candidates available yet for this mode.
                  </div>
                ) : (
                  matches.map((m) => {
                    const matchedListing =
                      m.kind === 'collab_listing'
                        ? listings.find((l) => l.id === m.id)
                        : undefined;

                    return (
                      <div key={m.id} className="zd-comm-reply-item">
                        <div className="zd-comm-card-top" style={{ alignItems: 'center' }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <h4
                              className="zd-comm-card-title"
                              style={{ fontSize: '0.88rem' }}
                            >
                              {m.title}
                            </h4>
                            <p className="zd-comm-author-sub" style={{ marginTop: 2 }}>
                              by {m.author.full_name}
                            </p>
                          </div>
                          <div
                            className="zd-comm-score-ring"
                            style={{ '--score': m.score } as React.CSSProperties}
                            title={`${m.score}% compatibility`}
                          >
                            <div className="zd-comm-score-ring-inner">{m.score}%</div>
                          </div>
                        </div>

                        <p className="zd-comm-card-body">{m.reason}</p>

                        <div className="zd-comm-tags">
                          {m.matchedSkills.map((s) => (
                            <span key={s} className="zd-comm-pill zd-comm-pill--emerald">
                              {s}
                            </span>
                          ))}
                          {m.missingSkills.map((s) => (
                            <span key={s} className="zd-comm-tag">
                              +{s}
                            </span>
                          ))}
                        </div>

                        <div className="zd-comm-actions" style={{ marginTop: 4 }}>
                          {m.kind === 'collab_listing' && matchedListing ? (
                            matchedListing.creator_id !== currentUserId &&
                            !matchedListing.user_request &&
                            matchedListing.status === 'open' ? (
                              <button
                                type="button"
                                className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                                onClick={() => openApplyDrawer(matchedListing, m.score)}
                              >
                                <Sparkles size={12} />
                                <span>Apply ({m.score}% Match)</span>
                              </button>
                            ) : null
                          ) : m.repoUrl ? (
                            <a
                              href={m.repoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="zd-comm-btn zd-comm-btn--sm"
                            >
                              <span>Inspect Repo</span>
                              <ExternalLink size={12} />
                            </a>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Post Squad Listing Modal */}
      {showCreateModal && (
        <div className="zd-comm-modal-backdrop" role="dialog" aria-modal="true">
          <form className="zd-comm-modal" onSubmit={handleCreateListing}>
            <div className="zd-comm-card-top">
              <div>
                <p className="zd-comm-eyebrow">Open Collaboration Board</p>
                <h2 className="zd-comm-card-title">Post a Squad Listing</h2>
              </div>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--sm"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
              >
                <X size={14} />
              </button>
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="squad-title">
                Squad / Initiative Title
              </label>
              <input
                id="squad-title"
                required
                minLength={3}
                maxLength={140}
                placeholder="e.g. Building an Open-Source RAG Debugger for Hackathon"
                className="zd-comm-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="squad-summary">
                Mission &amp; What You&apos;re Building
              </label>
              <textarea
                id="squad-summary"
                rows={3}
                required
                minLength={10}
                placeholder="Describe the scope, timeline, and what kind of teammates you need..."
                className="zd-comm-textarea"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </div>

            <div className="zd-comm-review-grid">
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="squad-roles">
                  Roles Needed (comma-separated)
                </label>
                <input
                  id="squad-roles"
                  required
                  className="zd-comm-input"
                  value={rolesInput}
                  onChange={(e) => setRolesInput(e.target.value)}
                />
              </div>
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="squad-spots">
                  Total Squad Spots
                </label>
                <input
                  id="squad-spots"
                  type="number"
                  min={2}
                  max={20}
                  required
                  className="zd-comm-input"
                  value={spotsTotal}
                  onChange={(e) => setSpotsTotal(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="squad-skills">
                Required Skills (comma-separated)
              </label>
              <input
                id="squad-skills"
                required
                className="zd-comm-input"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
              />
            </div>

            {myProjects.length > 0 && (
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="squad-project">
                  Link Existing Project (optional)
                </label>
                <select
                  id="squad-project"
                  className="zd-comm-select"
                  value={linkedProjectId}
                  onChange={(e) => setLinkedProjectId(e.target.value)}
                >
                  <option value="">None</option>
                  {myProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {createError && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{createError}</p>
            )}

            <div className="zd-comm-card-foot">
              <span className="zd-comm-author-sub">Creator fills spot 1 automatically</span>
              <div className="zd-comm-actions">
                <button
                  type="button"
                  className="zd-comm-btn zd-comm-btn--sm"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                >
                  {creating ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Users size={13} />
                  )}
                  <span>{creating ? 'Posting...' : 'Publish Listing'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* 1-Click Apply for Role Drawer */}
      {applyTarget && (
        <div className="zd-comm-drawer-backdrop" role="dialog" aria-modal="true">
          <form className="zd-comm-drawer" onSubmit={handleApplySubmit}>
            <div className="zd-comm-card-top">
              <div>
                <p className="zd-comm-eyebrow">1-Click Squad Application</p>
                <h2 className="zd-comm-card-title">{applyTarget.listing.title}</h2>
              </div>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--sm"
                onClick={() => setApplyTarget(null)}
                aria-label="Close drawer"
              >
                <X size={14} />
              </button>
            </div>

            {applyTarget.aiScore !== undefined && (
              <div className="zd-comm-pill zd-comm-pill--blue" style={{ alignSelf: 'flex-start' }}>
                <Sparkles size={12} />
                <span>AI Compatibility Score: {applyTarget.aiScore}%</span>
              </div>
            )}

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="apply-role">
                Role You&apos;re Applying For
              </label>
              <input
                id="apply-role"
                required
                minLength={2}
                maxLength={80}
                list="squad-role-options"
                className="zd-comm-input"
                value={roleApplied}
                onChange={(e) => setRoleApplied(e.target.value)}
              />
              <datalist id="squad-role-options">
                {applyTarget.listing.roles_needed.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="apply-pitch">
                Your Pitch &amp; Relevant Proof-of-Work
              </label>
              <textarea
                id="apply-pitch"
                rows={5}
                required
                minLength={10}
                placeholder="Share what you've built with this stack, your availability, and how you can help this squad ship..."
                className="zd-comm-textarea"
                value={pitchMd}
                onChange={(e) => setPitchMd(e.target.value)}
              />
            </div>

            {applyError && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{applyError}</p>
            )}

            <div className="zd-comm-card-foot" style={{ marginTop: 'auto' }}>
              <span className="zd-comm-author-sub">Notifies squad creator instantly</span>
              <div className="zd-comm-actions">
                <button
                  type="button"
                  className="zd-comm-btn zd-comm-btn--sm"
                  onClick={() => setApplyTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={applying}
                  className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                >
                  {applying ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Sparkles size={13} />
                  )}
                  <span>{applying ? 'Sending...' : 'Send Application'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

