'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Flame,
  GitPullRequest,
  Loader2,
  Plus,
  Rocket,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunitySectionKey,
  CommunityBootstrapData,
  CommunityCodeReview,
  CommunityCollabListing,
  CommunityCollabRequest,
  CommunityEvent,
  CommunityMentor,
  CommunityMentorshipRequest,
  CommunityPost,
  CommunityProject,
  CommunityVerifiedBadge,
  PostType,
  ProjectDifficulty,
} from '../types';
import { ArenaStudio } from './ArenaStudio';
import { CareerStudio } from './CareerStudio';
import { CodeReviewStudio } from './CodeReviewStudio';
import { MentorConnectPanel } from './MentorConnectPanel';
import { PulseFeed } from './PulseFeed';
import { SquadsCollabStudio } from './SquadsCollabStudio';
import '../community.css';

interface CommunityWorkspaceProps {
  initialData: CommunityBootstrapData;
  /** Which sub-route section to render */
  section: CommunitySectionKey;
  /** Optional projectId — passed to mentors section to auto-select code reviews */
  initialProjectId?: string | null;
}

const SECTION_META: Record<
  CommunitySectionKey,
  { title: string; sub: string; icon: typeof Flame; ctaLabel: string; ctaIcon: typeof Plus }
> = {
  pulse:   { title: 'Pulse',   sub: 'Showcases, Ship Logs & Q&A',              icon: Flame,          ctaLabel: '+ Ship / Post', ctaIcon: Plus },
  squads:  { title: 'Squads',  sub: 'Collab Board & AI Matchmaker',             icon: Users,          ctaLabel: '+ New Squad',   ctaIcon: Plus },
  mentors: { title: 'Mentor',  sub: '1:1 Mentors & Code Reviews',               icon: GitPullRequest, ctaLabel: 'Offer Mentorship', ctaIcon: Plus },
  arena:   { title: 'Arena',   sub: 'Hackathons & Skill Badges',                icon: Trophy,         ctaLabel: '+ Host Event',  ctaIcon: Plus },
  studio:  { title: 'Studio',  sub: 'Career AI, Mock Interviews & Roadmaps',    icon: Briefcase,      ctaLabel: 'Run Audit',     ctaIcon: Sparkles },
};

export default function CommunityWorkspace({ initialData, section, initialProjectId }: CommunityWorkspaceProps) {
  // /mentors inline view switch — auto-selects 'reviews' when initialProjectId present
  const [mentorView, setMentorView] = useState<'mentors' | 'reviews'>(
    initialProjectId ? 'reviews' : 'mentors'
  );

  const [projects, setProjects] = useState<CommunityProject[]>(initialData.projects);
  const [posts, setPosts] = useState<CommunityPost[]>(initialData.posts);
  const [reviews, setReviews] = useState<CommunityCodeReview[]>(initialData.reviews);
  const [collabListings, setCollabListings] = useState<CommunityCollabListing[]>(
    initialData.collabListings
  );
  const [collabRequests, setCollabRequests] = useState<CommunityCollabRequest[]>(
    initialData.collabRequests
  );
  const [mentors, setMentors] = useState<CommunityMentor[]>(initialData.mentors);
  const [mentorshipRequests, setMentorshipRequests] = useState<CommunityMentorshipRequest[]>(
    initialData.mentorshipRequests
  );
  const [events, setEvents] = useState<CommunityEvent[]>(initialData.events);
  const [verifiedBadges, setVerifiedBadges] = useState<CommunityVerifiedBadge[]>(
    initialData.verifiedBadges
  );
  const [selectedProjectForReview, setSelectedProjectForReview] =
    useState<CommunityProject | null>(null);

  // Unified modal — 'project' | 'post' | null; composerSeg selects which sub-form is shown
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerSeg, setComposerSeg] = useState<'project' | 'post'>('project');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Project form state
  const [projTitle, setProjTitle] = useState('');
  const [projTagline, setProjTagline] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projRepo, setProjRepo] = useState('');
  const [projDemo, setProjDemo] = useState('');
  const [projStack, setProjStack] = useState('Next.js, TypeScript, Supabase');
  const [projDifficulty, setProjDifficulty] = useState<ProjectDifficulty>('intermediate');
  const [projReview, setProjReview] = useState(true);

  // Post form state
  const [postType, setPostType] = useState<PostType>('ship_log');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postTags, setPostTags] = useState('nextjs, ai, build-in-public');

  const openComposer = (seg: 'project' | 'post') => {
    setFormError(null);
    setComposerSeg(seg);
    setComposerOpen(true);
  };

  const closeComposer = () => setComposerOpen(false);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const stackArr = projStack.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await fetch('/api/community/feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'project',
          title: projTitle.trim(),
          tagline: projTagline.trim(),
          description: projDesc.trim(),
          repo_url: projRepo.trim(),
          demo_url: projDemo.trim() || null,
          tech_stack: stackArr,
          difficulty: projDifficulty,
          looking_for_review: projReview,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        project?: CommunityProject;
        error?: string;
        details?: string[];
      };
      if (!res.ok || !json.project) {
        setFormError(json.details?.[0] || json.error || 'Failed to publish project.');
        return;
      }
      setProjects((prev) => [json.project!, ...prev]);
      setProjTitle(''); setProjTagline(''); setProjDesc(''); setProjRepo(''); setProjDemo('');
      closeComposer();
    } catch {
      setFormError('Network error publishing project.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const tagsArr = postTags.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean);
      const res = await fetch('/api/community/feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'post',
          post_type: postType,
          title: postTitle.trim(),
          body_md: postBody.trim(),
          tags: tagsArr,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        post?: CommunityPost;
        error?: string;
        details?: string[];
      };
      if (!res.ok || !json.post) {
        setFormError(json.details?.[0] || json.error || 'Failed to publish post.');
        return;
      }
      setPosts((prev) => [json.post!, ...prev]);
      setPostTitle(''); setPostBody('');
      closeComposer();
    } catch {
      setFormError('Network error publishing post.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleUpvote = async (targetType: 'project' | 'post', targetId: string) => {
    const res = await fetch('/api/community/upvote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_type: targetType, target_id: targetId }),
    });
    if (!res.ok) return;
    const json = (await res.json()) as { upvoted: boolean; upvotesCount: number };
    if (targetType === 'project') {
      setProjects((prev) =>
        prev.map((p) => p.id === targetId ? { ...p, user_has_upvoted: json.upvoted, upvotes_count: json.upvotesCount } : p)
      );
    } else {
      setPosts((prev) =>
        prev.map((p) => p.id === targetId ? { ...p, user_has_upvoted: json.upvoted, upvotes_count: json.upvotesCount } : p)
      );
    }
  };

  const handleReviewCreated = (review: CommunityCodeReview) => {
    setReviews((prev) => [review, ...prev]);
    setProjects((prev) =>
      prev.map((p) => p.id === review.project_id ? { ...p, reviews_count: p.reviews_count + 1 } : p)
    );
  };

  const meta = SECTION_META[section];
  const SectionIcon = meta.icon;
  const CtaIcon = meta.ctaIcon;

  return (
    <div className="zd-comm-shell">
      <div className="zd-comm-container">

        {/* ── Migration Warning ── */}
        {!initialData.migrated && (
          <div className="zd-comm-banner-warn" role="status">
            <AlertTriangle size={18} style={{ flexShrink: 0 }} />
            <span>
              Database tables from <code>supabase/migrations/011_community_network.sql</code> are not applied yet.
              Apply migration 011 to persist live projects, posts, and code reviews.
            </span>
          </div>
        )}

        {/* ── Minimalist Section Header Bar ── */}
        <header className="zd-comm-bar" aria-label={`08 Community — ${meta.title}`}>
          <div className="zd-comm-bar__info">
            <SectionIcon size={16} style={{ color: 'var(--comm-accent-bright, #34d399)', flexShrink: 0 }} aria-hidden="true" />
            <h1 className="zd-comm-bar__title">{meta.title}</h1>
            <p className="zd-comm-bar__sub">{meta.sub}</p>
          </div>

          <div className="zd-comm-bar__actions">
            {/* /pulse gets its own CTA that opens the unified segmented modal */}
            {section === 'pulse' && (
              <>
                <button
                  type="button"
                  className="zd-comm-btn"
                  onClick={() => openComposer('post')}
                >
                  <Plus size={14} />
                  <span>New Post</span>
                </button>
                <button
                  type="button"
                  className="zd-comm-btn zd-comm-btn--primary"
                  onClick={() => openComposer('project')}
                >
                  <Rocket size={14} />
                  <span>Ship Project</span>
                </button>
              </>
            )}

            {/* Other sections get a single contextual CTA */}
            {section !== 'pulse' && section !== 'mentors' && (
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--primary"
                onClick={() => {
                  if (section === 'squads') openComposer('post');
                  else openComposer('project');
                }}
              >
                <CtaIcon size={14} />
                <span>{meta.ctaLabel}</span>
              </button>
            )}

            {/* /mentors: inline view switch + CTA */}
            {section === 'mentors' && (
              <>
                <div className="zd-comm-segmented" role="group" aria-label="Mentor section view">
                  <button
                    type="button"
                    className={`zd-comm-segmented-btn${mentorView === 'mentors' ? ' is-active' : ''}`}
                    onClick={() => setMentorView('mentors')}
                  >
                    1:1 Mentors
                  </button>
                  <button
                    type="button"
                    className={`zd-comm-segmented-btn${mentorView === 'reviews' ? ' is-active' : ''}`}
                    onClick={() => setMentorView('reviews')}
                  >
                    Code Reviews
                  </button>
                </div>
                <button
                  type="button"
                  className="zd-comm-btn zd-comm-btn--primary"
                  onClick={() => openComposer('project')}
                >
                  <CtaIcon size={14} />
                  <span>{meta.ctaLabel}</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* ── Active Section ── */}

        {section === 'pulse' && (
          <PulseFeed
            projects={projects}
            posts={posts}
            currentUserId={initialData.currentUserId}
            onToggleUpvote={handleToggleUpvote}
            onOpenCodeReview={(project) => {
              // Navigate to mentors route with projectId query
              window.location.href = `/dashboard/community/mentors?projectId=${project.id}`;
            }}
            onPostUpdated={(updated) =>
              setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
            }
          />
        )}

        {section === 'squads' && (
          <SquadsCollabStudio
            listings={collabListings}
            requests={collabRequests}
            projects={projects}
            currentUserId={initialData.currentUserId}
            onListingCreated={(listing) => setCollabListings((prev) => [listing, ...prev])}
            onListingUpdated={(updated) =>
              setCollabListings((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
            }
            onRequestCreated={(req) => setCollabRequests((prev) => [req, ...prev])}
            onRequestUpdated={(updated) =>
              setCollabRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
            }
          />
        )}

        {section === 'mentors' && (
          <div className="zd-comm-column" style={{ gap: 22 }}>
            {mentorView === 'mentors' && (
              <MentorConnectPanel
                mentors={mentors}
                requests={mentorshipRequests}
                currentUserId={initialData.currentUserId}
                onMentorSaved={(saved) =>
                  setMentors((prev) => {
                    const exists = prev.some((m) => m.user_id === saved.user_id);
                    if (exists) return prev.map((m) => (m.user_id === saved.user_id ? saved : m));
                    return [saved, ...prev];
                  })
                }
                onRequestCreated={(req) => setMentorshipRequests((prev) => [req, ...prev])}
                onRequestUpdated={(updated) =>
                  setMentorshipRequests((prev) =>
                    prev.map((r) => (r.id === updated.id ? updated : r))
                  )
                }
              />
            )}
            {mentorView === 'reviews' && (
              <CodeReviewStudio
                projects={projects}
                reviews={reviews}
                selectedProjectForReview={selectedProjectForReview}
                onSelectProjectForReview={setSelectedProjectForReview}
                onReviewCreated={handleReviewCreated}
                initialProjectId={initialProjectId ?? null}
              />
            )}
          </div>
        )}

        {section === 'arena' && (
          <ArenaStudio
            events={events}
            verifiedBadges={verifiedBadges}
            currentUserId={initialData.currentUserId}
            onEventCreated={(created) => setEvents((prev) => [created, ...prev])}
            onSubmissionUpserted={(eventId, submission) =>
              setEvents((prev) =>
                prev.map((ev) => {
                  if (ev.id !== eventId) return ev;
                  const isNew = !ev.user_submission;
                  return {
                    ...ev,
                    submissions_count: isNew ? ev.submissions_count + 1 : ev.submissions_count,
                    participants_count: isNew ? ev.participants_count + 1 : ev.participants_count,
                    user_submission: submission,
                  };
                })
              )
            }
            onBadgeMinted={(badge) =>
              setVerifiedBadges((prev) =>
                prev.some((b) => b.slug === badge.slug) ? prev : [badge, ...prev]
              )
            }
          />
        )}

        {section === 'studio' && (
          <CareerStudio
            initialReports={initialData.careerReports}
            projectsCount={projects.length}
            badgesCount={verifiedBadges.length}
          />
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          UNIFIED COMPOSER MODAL — Segmented: Project Showcase / Pulse Post
          Refinement #4: clear segmented switch + Refinement #2: modal carries vars
          ══════════════════════════════════════════════════════════════════ */}
      {composerOpen && (
        <div
          className="zd-comm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Compose a project or post"
        >
          <div className="zd-comm-modal">
            {/* Modal header with segmented switch */}
            <div className="zd-comm-card-top">
              <div className="zd-comm-modal-seg" role="group" aria-label="Compose type">
                <button
                  type="button"
                  className={`zd-comm-modal-seg-btn${composerSeg === 'project' ? ' is-active' : ''}`}
                  onClick={() => { setComposerSeg('project'); setFormError(null); }}
                >
                  🚀 Project Showcase
                </button>
                <button
                  type="button"
                  className={`zd-comm-modal-seg-btn${composerSeg === 'post' ? ' is-active' : ''}`}
                  onClick={() => { setComposerSeg('post'); setFormError(null); }}
                >
                  ✨ Pulse Post
                </button>
              </div>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--sm"
                onClick={closeComposer}
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>

            {/* ── Project Showcase Form ── */}
            {composerSeg === 'project' && (
              <form onSubmit={handleCreateProject} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <p className="zd-comm-eyebrow">Project Showcase</p>
                  <h2 className="zd-comm-card-title">Ship a Project to ZEVRA Pulse</h2>
                </div>

                <div className="zd-comm-field">
                  <label className="zd-comm-label" htmlFor="proj-title">Project Title</label>
                  <input id="proj-title" required minLength={2} maxLength={120}
                    placeholder="e.g. ZEVRA Neural Code Auditor"
                    className="zd-comm-input" value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)} />
                </div>

                <div className="zd-comm-field">
                  <label className="zd-comm-label" htmlFor="proj-tagline">One-Line Tagline</label>
                  <input id="proj-tagline" required minLength={2} maxLength={180}
                    placeholder="Automated AST + LLM security scanner for Next.js repos"
                    className="zd-comm-input" value={projTagline}
                    onChange={(e) => setProjTagline(e.target.value)} />
                </div>

                <div className="zd-comm-field">
                  <label className="zd-comm-label" htmlFor="proj-desc">Architecture & What You Built</label>
                  <textarea id="proj-desc" rows={3} required minLength={10}
                    placeholder="Describe the core problem, stack choices, and what kind of feedback you want..."
                    className="zd-comm-textarea" value={projDesc}
                    onChange={(e) => setProjDesc(e.target.value)} />
                </div>

                <div className="zd-comm-review-grid">
                  <div className="zd-comm-field">
                    <label className="zd-comm-label" htmlFor="proj-repo">GitHub Repo URL *</label>
                    <input id="proj-repo" type="url" required placeholder="https://github.com/user/repo"
                      className="zd-comm-input" value={projRepo}
                      onChange={(e) => setProjRepo(e.target.value)} />
                  </div>
                  <div className="zd-comm-field">
                    <label className="zd-comm-label" htmlFor="proj-demo">Live Demo URL (optional)</label>
                    <input id="proj-demo" type="url" placeholder="https://demo.vercel.app"
                      className="zd-comm-input" value={projDemo}
                      onChange={(e) => setProjDemo(e.target.value)} />
                  </div>
                </div>

                <div className="zd-comm-review-grid">
                  <div className="zd-comm-field">
                    <label className="zd-comm-label" htmlFor="proj-stack">Tech Stack (comma-separated)</label>
                    <input id="proj-stack" className="zd-comm-input" value={projStack}
                      onChange={(e) => setProjStack(e.target.value)} />
                  </div>
                  <div className="zd-comm-field">
                    <label className="zd-comm-label" htmlFor="proj-diff">Difficulty Level</label>
                    <select id="proj-diff" className="zd-comm-select" value={projDifficulty}
                      onChange={(e) => setProjDifficulty(e.target.value as ProjectDifficulty)}>
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: '#cbd5e1', cursor: 'pointer' }}>
                  <input type="checkbox" checked={projReview} onChange={(e) => setProjReview(e.target.checked)} />
                  <span>Open this project for structured 4-point Peer Code Reviews</span>
                </label>

                {formError && <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{formError}</p>}

                <div className="zd-comm-card-foot">
                  <span className="zd-comm-author-sub">Logs Proof-of-Work to Pillar 08</span>
                  <div className="zd-comm-actions">
                    <button type="button" className="zd-comm-btn zd-comm-btn--sm" onClick={closeComposer}>Cancel</button>
                    <button type="submit" disabled={submitting} className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm">
                      {submitting ? <Loader2 size={13} className="animate-spin" /> : <Rocket size={13} />}
                      <span>{submitting ? 'Shipping...' : 'Publish Project'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* ── Pulse Post Form (Ship Log / Discussion / Q&A) ── */}
            {composerSeg === 'post' && (
              <form onSubmit={handleCreatePost} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <p className="zd-comm-eyebrow">Community Pulse</p>
                  <h2 className="zd-comm-card-title">Share a Ship Log, Discussion, or Q&A</h2>
                </div>

                {/* Post type selector as inline segmented control */}
                <div className="zd-comm-segmented" role="group" aria-label="Post type">
                  {(['ship_log', 'discussion', 'question'] as PostType[]).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      className={`zd-comm-segmented-btn${postType === pt ? ' is-active' : ''}`}
                      onClick={() => setPostType(pt)}
                    >
                      {pt === 'ship_log' ? '🚢 Ship Log' : pt === 'discussion' ? '💬 Discussion' : '❓ Q&A'}
                    </button>
                  ))}
                </div>

                <div className="zd-comm-field">
                  <label className="zd-comm-label" htmlFor="post-title">Title</label>
                  <input id="post-title" required minLength={3} maxLength={160}
                    placeholder="e.g. How we cut RAG embedding latency by 60% with pgvector"
                    className="zd-comm-input" value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)} />
                </div>

                <div className="zd-comm-field">
                  <label className="zd-comm-label" htmlFor="post-body">Details (Markdown supported)</label>
                  <textarea id="post-body" rows={4} required minLength={5}
                    placeholder="Share what you shipped, benchmarks, code snippets, or your exact blocker..."
                    className="zd-comm-textarea" value={postBody}
                    onChange={(e) => setPostBody(e.target.value)} />
                </div>

                <div className="zd-comm-field">
                  <label className="zd-comm-label" htmlFor="post-tags">Tags (comma-separated)</label>
                  <input id="post-tags" className="zd-comm-input" value={postTags}
                    onChange={(e) => setPostTags(e.target.value)} />
                </div>

                {formError && <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{formError}</p>}

                <div className="zd-comm-card-foot">
                  <span className="zd-comm-author-sub">Logs Proof-of-Work to Pillar 08</span>
                  <div className="zd-comm-actions">
                    <button type="button" className="zd-comm-btn zd-comm-btn--sm" onClick={closeComposer}>Cancel</button>
                    <button type="submit" disabled={submitting} className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm">
                      {submitting ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                      <span>{submitting ? 'Publishing...' : 'Publish Post'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
