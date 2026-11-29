'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  Inbox,
  Loader2,
  Search,
  Sparkles,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import type { CommunityMentor, CommunityMentorshipRequest } from '../types';
import { AuthorBadge } from './AuthorBadge';

interface MentorConnectPanelProps {
  mentors: CommunityMentor[];
  requests: CommunityMentorshipRequest[];
  currentUserId: string;
  onMentorSaved: (mentor: CommunityMentor) => void;
  onRequestCreated: (request: CommunityMentorshipRequest) => void;
  onRequestUpdated: (request: CommunityMentorshipRequest) => void;
}

export function MentorConnectPanel({
  mentors,
  requests,
  currentUserId,
  onMentorSaved,
  onRequestCreated,
  onRequestUpdated,
}: MentorConnectPanelProps) {
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const myMentorProfile = useMemo(
    () => mentors.find((m) => m.user_id === currentUserId) ?? null,
    [mentors, currentUserId]
  );

  // Become / Edit Mentor modal
  const [showMentorModal, setShowMentorModal] = useState(false);
  const [domainsInput, setDomainsInput] = useState(
    myMentorProfile?.domains.join(', ') || 'Next.js, AI Agents, System Design'
  );
  const [bioMd, setBioMd] = useState(myMentorProfile?.bio_md || '');
  const [maxMentees, setMaxMentees] = useState(myMentorProfile?.max_mentees ?? 3);
  const [isAvailable, setIsAvailable] = useState(myMentorProfile?.is_available ?? true);
  const [savingMentor, setSavingMentor] = useState(false);
  const [mentorError, setMentorError] = useState<string | null>(null);

  // Request 1:1 Mentorship modal
  const [selectedMentor, setSelectedMentor] = useState<CommunityMentor | null>(null);
  const [topic, setTopic] = useState('');
  const [goalMd, setGoalMd] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  // Responding state
  const [updatingReqId, setUpdatingReqId] = useState<string | null>(null);

  const popularDomains = useMemo(() => {
    const set = new Set<string>();
    for (const m of mentors) {
      for (const d of m.domains) {
        set.add(d);
      }
    }
    return Array.from(set).slice(0, 6);
  }, [mentors]);

  const filteredMentors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mentors.filter((m) => {
      if (
        domainFilter !== 'all' &&
        !m.domains.some((d) => d.toLowerCase() === domainFilter.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        const hay = `${m.profile.full_name} ${m.domains.join(' ')} ${m.bio_md}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mentors, domainFilter, searchQuery]);

  const incomingRequests = useMemo(
    () => requests.filter((r) => r.mentor_id === currentUserId),
    [requests, currentUserId]
  );

  const outgoingRequests = useMemo(
    () => requests.filter((r) => r.mentee_id === currentUserId),
    [requests, currentUserId]
  );

  const handleSaveMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMentor(true);
    setMentorError(null);
    try {
      const domains = domainsInput
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);

      const res = await fetch('/api/community/mentors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'mentor_profile',
          domains,
          bio_md: bioMd.trim(),
          max_mentees: Number(maxMentees),
          is_available: isAvailable,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        mentor?: CommunityMentor;
        error?: string;
        details?: string[];
      };

      if (!res.ok || !json.mentor) {
        setMentorError(json.details?.[0] || json.error || 'Failed to save mentor profile.');
        return;
      }

      onMentorSaved(json.mentor);
      setShowMentorModal(false);
    } catch {
      setMentorError('Network error saving mentor profile.');
    } finally {
      setSavingMentor(false);
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMentor) return;
    setRequesting(true);
    setRequestError(null);

    try {
      const res = await fetch('/api/community/mentors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'mentorship_request',
          mentor_id: selectedMentor.user_id,
          topic: topic.trim(),
          goal_md: goalMd.trim(),
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        request?: CommunityMentorshipRequest;
        error?: string;
        details?: string[];
      };

      if (!res.ok || !json.request) {
        setRequestError(json.details?.[0] || json.error || 'Failed to send mentorship request.');
        return;
      }

      onRequestCreated(json.request);
      setTopic('');
      setGoalMd('');
      setSelectedMentor(null);
    } catch {
      setRequestError('Network error sending mentorship request.');
    } finally {
      setRequesting(false);
    }
  };

  const handleUpdateRequest = async (
    requestId: string,
    status: 'accepted' | 'declined' | 'completed'
  ) => {
    setUpdatingReqId(requestId);
    try {
      const res = await fetch('/api/community/mentors', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId, status }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        request?: CommunityMentorshipRequest;
        mentor?: { active_mentees: number };
      };

      if (!res.ok || !json.request) return;

      onRequestUpdated(json.request);
      if (json.mentor && myMentorProfile) {
        onMentorSaved({
          ...myMentorProfile,
          active_mentees: json.mentor.active_mentees,
        });
      }
    } finally {
      setUpdatingReqId(null);
    }
  };

  return (
    <div className="zd-comm-column">
      {/* Header & Toolbar */}
      <div className="zd-comm-section-head">
        <h2 className="zd-comm-section-title">
          <GraduationCap size={17} color="#34d399" />
          <span>Mentor Connect Â· Verified 1:1 Pairing ({filteredMentors.length})</span>
        </h2>
        <button
          type="button"
          className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
          onClick={() => {
            setMentorError(null);
            setShowMentorModal(true);
          }}
        >
          <UserPlus size={13} />
          <span>{myMentorProfile ? 'Edit Mentor Profile' : 'Become a Mentor'}</span>
        </button>
      </div>

      <div className="zd-comm-toolbar">
        <div className="zd-comm-filters">
          <button
            type="button"
            className={`zd-comm-chip ${domainFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setDomainFilter('all')}
          >
            All Domains
          </button>
          {popularDomains.map((domain) => (
            <button
              key={domain}
              type="button"
              className={`zd-comm-chip ${domainFilter === domain ? 'is-active' : ''}`}
              onClick={() => setDomainFilter((prev) => (prev === domain ? 'all' : domain))}
            >
              {domain}
            </button>
          ))}
        </div>

        <div className="zd-comm-search">
          <Search size={13} color="rgba(148,163,184,0.75)" />
          <input
            type="text"
            placeholder="Search mentors or topics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Mentor Directory Grid */}
      {filteredMentors.length === 0 ? (
        <div className="zd-comm-empty">
          No mentors match your filter yet. Click &ldquo;Become a Mentor&rdquo; to open your 1:1 office hours!
        </div>
      ) : (
        <div className="zd-comm-mentor-grid">
          {filteredMentors.map((mentor) => {
            const openSlots = Math.max(0, mentor.max_mentees - mentor.active_mentees);
            const isSelf = mentor.user_id === currentUserId;

            return (
              <article key={mentor.user_id} className="zd-comm-card">
                <div className="zd-comm-card-top">
                  <AuthorBadge
                    author={mentor.profile}
                    subtitle={`${openSlots} of ${mentor.max_mentees} slots open`}
                  />
                  <span
                    className={`zd-comm-pill ${
                      mentor.is_available && openSlots > 0
                        ? 'zd-comm-pill--emerald'
                        : 'zd-comm-pill--emerald'
                    }`}
                  >
                    {mentor.is_available && openSlots > 0 ? 'Available' : 'Full / Paused'}
                  </span>
                </div>

                <p className="zd-comm-card-body">{mentor.bio_md}</p>

                <div className="zd-comm-tags">
                  {mentor.domains.map((domain) => (
                    <span key={domain} className="zd-comm-pill zd-comm-pill--blue">
                      {domain}
                    </span>
                  ))}
                </div>

                <div className="zd-comm-card-foot">
                  <span className="zd-comm-author-sub">
                    {mentor.active_mentees} active mentee{mentor.active_mentees === 1 ? '' : 's'}
                  </span>
                  {isSelf ? (
                    <span className="zd-comm-pill zd-comm-pill--emerald">Your Mentor Card</span>
                  ) : (
                    <button
                      type="button"
                      disabled={!mentor.is_available || openSlots <= 0}
                      className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                      onClick={() => {
                        setRequestError(null);
                        setSelectedMentor(mentor);
                      }}
                    >
                      <Sparkles size={12} />
                      <span>Request 1:1</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Mentorship Inbox (Incoming + Outgoing) */}
      {(incomingRequests.length > 0 || outgoingRequests.length > 0) && (
        <div className="zd-comm-card">
          <div className="zd-comm-section-head">
            <h3 className="zd-comm-section-title">
              <Inbox size={15} color="#34d399" />
              <span>Mentorship Inbox ({incomingRequests.length + outgoingRequests.length})</span>
            </h3>
          </div>

          <div className="zd-comm-column">
            {incomingRequests.map((req) => (
              <div key={req.id} className="zd-comm-reply-item">
                <div className="zd-comm-card-top">
                  {req.mentee && (
                    <AuthorBadge author={req.mentee} subtitle="Incoming Mentee Request" />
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
                <strong style={{ fontSize: '0.84rem', color: '#f8fafc' }}>{req.topic}</strong>
                <p className="zd-comm-card-body">{req.goal_md}</p>
                {req.status === 'pending' && (
                  <div className="zd-comm-actions">
                    <button
                      type="button"
                      disabled={updatingReqId === req.id}
                      className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                      onClick={() => handleUpdateRequest(req.id, 'accepted')}
                    >
                      <CheckCircle2 size={12} />
                      <span>Accept Mentee</span>
                    </button>
                    <button
                      type="button"
                      disabled={updatingReqId === req.id}
                      className="zd-comm-btn zd-comm-btn--sm"
                      onClick={() => handleUpdateRequest(req.id, 'declined')}
                    >
                      <XCircle size={12} />
                      <span>Decline</span>
                    </button>
                  </div>
                )}
                {req.status === 'accepted' && (
                  <div className="zd-comm-actions">
                    <button
                      type="button"
                      disabled={updatingReqId === req.id}
                      className="zd-comm-btn zd-comm-btn--sm"
                      onClick={() => handleUpdateRequest(req.id, 'completed')}
                    >
                      <CheckCircle2 size={12} />
                      <span>Mark Session Completed</span>
                    </button>
                  </div>
                )}
              </div>
            ))}

            {outgoingRequests.map((req) => (
              <div key={req.id} className="zd-comm-reply-item">
                <div className="zd-comm-card-top">
                  {req.mentor && (
                    <AuthorBadge author={req.mentor} subtitle="Your Outgoing Request" />
                  )}
                  <span
                    className={`zd-comm-pill ${
                      req.status === 'accepted'
                        ? 'zd-comm-pill--emerald'
                        : req.status === 'declined'
                          ? 'zd-comm-pill--emerald'
                          : 'zd-comm-pill--blue'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
                <strong style={{ fontSize: '0.84rem', color: '#f8fafc' }}>{req.topic}</strong>
                <p className="zd-comm-card-body">{req.goal_md}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Become / Edit Mentor Modal */}
      {showMentorModal && (
        <div className="zd-comm-modal-backdrop" role="dialog" aria-modal="true">
          <form className="zd-comm-modal" onSubmit={handleSaveMentor}>
            <div className="zd-comm-card-top">
              <div>
                <p className="zd-comm-eyebrow">Mentor Directory</p>
                <h3 className="zd-comm-card-title">
                  {myMentorProfile ? 'Update Your Mentor Profile' : 'Register as a ZEVRA Mentor'}
                </h3>
              </div>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--sm"
                onClick={() => setShowMentorModal(false)}
                aria-label="Close modal"
              >
                <X size={14} />
              </button>
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="mentor-domains">
                Mentorship Domains (comma-separated)
              </label>
              <input
                id="mentor-domains"
                required
                className="zd-comm-input"
                value={domainsInput}
                onChange={(e) => setDomainsInput(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="mentor-bio">
                Mentorship Bio &amp; How You Help
              </label>
              <textarea
                id="mentor-bio"
                rows={3}
                required
                minLength={10}
                placeholder="Share your engineering background, projects shipped, and what mentees can bring to 1:1s..."
                className="zd-comm-textarea"
                value={bioMd}
                onChange={(e) => setBioMd(e.target.value)}
              />
            </div>

            <div className="zd-comm-review-grid">
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="mentor-max">
                  Max Active Mentees
                </label>
                <input
                  id="mentor-max"
                  type="number"
                  min={1}
                  max={15}
                  required
                  className="zd-comm-input"
                  value={maxMentees}
                  onChange={(e) => setMaxMentees(Number(e.target.value))}
                />
              </div>
              <div className="zd-comm-field" style={{ justifyContent: 'flex-end' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.8rem',
                    color: '#cbd5e1',
                    cursor: 'pointer',
                    paddingBottom: 8,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                  />
                  <span>Open for new mentorship requests</span>
                </label>
              </div>
            </div>

            {mentorError && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{mentorError}</p>
            )}

            <div className="zd-comm-card-foot">
              <span className="zd-comm-author-sub">Listed immediately in Mentor Connect</span>
              <div className="zd-comm-actions">
                <button
                  type="button"
                  className="zd-comm-btn zd-comm-btn--sm"
                  onClick={() => setShowMentorModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMentor}
                  className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                >
                  {savingMentor ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <GraduationCap size={13} />
                  )}
                  <span>{savingMentor ? 'Saving...' : 'Save Mentor Profile'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Request 1:1 Mentorship Modal */}
      {selectedMentor && (
        <div className="zd-comm-modal-backdrop" role="dialog" aria-modal="true">
          <form className="zd-comm-modal" onSubmit={handleSubmitRequest}>
            <div className="zd-comm-card-top">
              <div>
                <p className="zd-comm-eyebrow">1:1 Mentorship Request</p>
                <h3 className="zd-comm-card-title">
                  Pair with {selectedMentor.profile.full_name}
                </h3>
              </div>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--sm"
                onClick={() => setSelectedMentor(null)}
                aria-label="Close modal"
              >
                <X size={14} />
              </button>
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="req-topic">
                Mentorship Topic
              </label>
              <input
                id="req-topic"
                required
                minLength={3}
                maxLength={140}
                placeholder="e.g. Scaling Next.js + Supabase RLS for my capstone"
                className="zd-comm-input"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="req-goal">
                What You Want to Achieve
              </label>
              <textarea
                id="req-goal"
                rows={4}
                required
                minLength={10}
                placeholder="Describe your current progress, exact blocker, and what a successful 1:1 session looks like..."
                className="zd-comm-textarea"
                value={goalMd}
                onChange={(e) => setGoalMd(e.target.value)}
              />
            </div>

            {requestError && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{requestError}</p>
            )}

            <div className="zd-comm-card-foot">
              <span className="zd-comm-author-sub">Notifies mentor immediately</span>
              <div className="zd-comm-actions">
                <button
                  type="button"
                  className="zd-comm-btn zd-comm-btn--sm"
                  onClick={() => setSelectedMentor(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={requesting}
                  className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                >
                  {requesting ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Sparkles size={13} />
                  )}
                  <span>{requesting ? 'Sending...' : 'Send Request'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

