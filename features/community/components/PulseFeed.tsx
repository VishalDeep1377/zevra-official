'use client';

import { useState } from 'react';
import {
  ArrowBigUp,
  CheckCircle2,
  Code2,
  ExternalLink,
  Flame,
  HelpCircle,
  Loader2,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type {
  CommunityPost,
  CommunityProject,
  CommunityReply,
  PostType,
} from '../types';
import { AuthorBadge } from './AuthorBadge';
import { useSaveToVault } from '@/features/vault/hooks/useSaveToVault';
import SaveToVaultButton from '@/features/vault/components/SaveToVaultButton';

function PulseVaultBookmarkBtn({
  id,
  itemType,
  title,
  summary,
  contentMd,
  tags,
}: {
  id: string;
  itemType: 'showcase' | 'post';
  title: string;
  summary: string;
  contentMd: string;
  tags: string[];
}) {
  const { status, saveItem } = useSaveToVault();
  return (
    <SaveToVaultButton
      status={status}
      pillarKey="community"
      variant="subtle"
      label="Save"
      onClick={() =>
        void saveItem({
          pillarKey: 'community',
          itemType,
          title,
          summary: summary.slice(0, 280),
          contentMd,
          tags,
          sourceUrl: '/dashboard/community/pulse',
          dedupeKey: `community:${itemType}:${id}`,
        })
      }
    />
  );
}

type FeedFilter = 'all' | 'projects' | PostType;

interface PulseFeedProps {
  projects: CommunityProject[];
  posts: CommunityPost[];
  currentUserId: string;
  onToggleUpvote: (targetType: 'project' | 'post', targetId: string) => Promise<void>;
  onOpenCodeReview: (project: CommunityProject) => void;
  onPostUpdated: (updatedPost: CommunityPost) => void;
}

const POST_TYPE_META: Record<PostType, { label: string; pillClass: string }> = {
  ship_log: { label: 'Ship Log', pillClass: 'zd-comm-pill--emerald' },
  discussion: { label: 'Discussion', pillClass: 'zd-comm-pill--blue' },
  question: { label: 'Q&A', pillClass: 'zd-comm-pill--emerald' },
};

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function PulseFeed({
  projects,
  posts,
  currentUserId,
  onToggleUpvote,
  onOpenCodeReview,
  onPostUpdated,
}: PulseFeedProps) {
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [repliesByPost, setRepliesByPost] = useState<Record<string, CommunityReply[]>>({});
  const [loadingRepliesId, setLoadingRepliesId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const q = search.trim().toLowerCase();

  const filteredProjects =
    filter === 'all' || filter === 'projects'
      ? projects.filter(
          (p) =>
            !q ||
            p.title.toLowerCase().includes(q) ||
            p.tagline.toLowerCase().includes(q) ||
            p.tech_stack.some((t) => t.toLowerCase().includes(q))
        )
      : [];

  const filteredPosts =
    filter === 'projects'
      ? []
      : posts.filter((p) => {
          if (filter !== 'all' && p.post_type !== filter) return false;
          if (!q) return true;
          return (
            p.title.toLowerCase().includes(q) ||
            p.body_md.toLowerCase().includes(q) ||
            p.tags.some((t) => t.toLowerCase().includes(q))
          );
        });

  const toggleReplies = async (postId: string) => {
    if (expandedPostId === postId) {
      setExpandedPostId(null);
      return;
    }
    setExpandedPostId(postId);
    if (repliesByPost[postId]) return;

    setLoadingRepliesId(postId);
    try {
      const res = await fetch(`/api/community/replies?postId=${encodeURIComponent(postId)}`);
      const json = (await res.json().catch(() => ({}))) as { replies?: CommunityReply[] };
      setRepliesByPost((prev) => ({ ...prev, [postId]: json.replies ?? [] }));
    } finally {
      setLoadingRepliesId(null);
    }
  };

  const handleSendReply = async (post: CommunityPost) => {
    const trimmed = replyDraft.trim();
    if (!trimmed) return;
    setSendingReply(true);
    try {
      const res = await fetch('/api/community/replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_id: post.id, body_md: trimmed }),
      });
      const json = (await res.json().catch(() => ({}))) as { reply?: CommunityReply };
      if (res.ok && json.reply) {
        setRepliesByPost((prev) => ({
          ...prev,
          [post.id]: [...(prev[post.id] ?? []), json.reply!],
        }));
        onPostUpdated({ ...post, replies_count: post.replies_count + 1 });
        setReplyDraft('');
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleAcceptSolution = async (post: CommunityPost, replyId: string) => {
    const res = await fetch('/api/community/replies', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post_id: post.id, reply_id: replyId }),
    });
    if (res.ok) {
      setRepliesByPost((prev) => ({
        ...prev,
        [post.id]: (prev[post.id] ?? []).map((r) => ({
          ...r,
          is_accepted: r.id === replyId,
        })),
      }));
      onPostUpdated({ ...post, accepted_reply_id: replyId });
    }
  };

  return (
    <div className="zd-comm-column">
      {/* Filter & Search Toolbar */}
      <div className="zd-comm-toolbar">
        <div className="zd-comm-filters" role="tablist" aria-label="Pulse feed filters">
          {(
            [
              { key: 'all', label: 'All Pulse' },
              { key: 'projects', label: 'Project Showcases' },
              { key: 'ship_log', label: 'Ship Logs' },
              { key: 'discussion', label: 'Discussions' },
              { key: 'question', label: 'Q&A' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              className={`zd-comm-chip ${filter === item.key ? 'is-active' : ''}`}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="zd-comm-search">
          <Search size={14} color="#94a3b8" />
          <input
            type="search"
            placeholder="Search projects, tags, stacks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search community feed"
          />
        </div>
      </div>

      {/* Main 2-Column Pulse Layout */}
      <div className="zd-comm-feed-grid">
        {/* Left: Ship Logs, Discussions, Q&A */}
        <div className="zd-comm-column">
          <div className="zd-comm-section-head">
            <h2 className="zd-comm-section-title">
              <Flame size={16} color="#34d399" />
              <span>Build-in-Public &amp; Q&amp;A ({filteredPosts.length})</span>
            </h2>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="zd-comm-empty">
              No posts match this filter yet. Click &ldquo;+ New Post&rdquo; to share a ship log, discussion, or technical question.
            </div>
          ) : (
            filteredPosts.map((post) => {
              const meta = POST_TYPE_META[post.post_type];
              const isExpanded = expandedPostId === post.id;
              const replies = repliesByPost[post.id] ?? [];

              return (
                <article key={post.id} className="zd-comm-card">
                  <div className="zd-comm-card-top">
                    <AuthorBadge
                      author={post.author}
                      subtitle={formatShortDate(post.created_at)}
                    />
                    <div className="zd-comm-pill-row">
                      <span className={`zd-comm-pill ${meta.pillClass}`}>
                        {post.post_type === 'question' && <HelpCircle size={11} />}
                        <span>{meta.label}</span>
                      </span>
                      {post.accepted_reply_id && (
                        <span className="zd-comm-pill zd-comm-pill--emerald">
                          <CheckCircle2 size={11} />
                          <span>Accepted Solution</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="zd-comm-card-title">{post.title}</h3>
                    <p className="zd-comm-card-body" style={{ marginTop: 6 }}>
                      {post.body_md}
                    </p>
                  </div>

                  {post.tags.length > 0 && (
                    <div className="zd-comm-tags">
                      {post.tags.map((tag) => (
                        <span key={tag} className="zd-comm-tag">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="zd-comm-card-foot">
                    <div className="zd-comm-pill-row">
                      <button
                        type="button"
                        className={`zd-comm-upvote-btn ${post.user_has_upvoted ? 'is-upvoted' : ''}`}
                        onClick={() => onToggleUpvote('post', post.id)}
                      >
                        <ArrowBigUp size={15} />
                        <span>{post.upvotes_count}</span>
                      </button>
                      <button
                        type="button"
                        className="zd-comm-upvote-btn"
                        onClick={() => toggleReplies(post.id)}
                      >
                        <MessageSquare size={13} />
                        <span>
                          {post.replies_count}{' '}
                          {post.replies_count === 1 ? 'Reply' : 'Replies'}
                        </span>
                      </button>
                      <PulseVaultBookmarkBtn
                        id={post.id}
                        itemType="post"
                        title={post.title}
                        summary={post.body_md}
                        contentMd={`# ${post.title}\n\n${post.body_md}`}
                        tags={['community', 'pulse', post.post_type, ...post.tags]}
                      />
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="zd-comm-replies-box">
                      {loadingRepliesId === post.id ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: '#94a3b8' }}>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Loading replies...</span>
                        </div>
                      ) : replies.length === 0 ? (
                        <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                          No replies yet. Start the thread below!
                        </p>
                      ) : (
                        replies.map((reply) => {
                          const canAccept =
                            post.post_type === 'question' &&
                            post.author_id === currentUserId &&
                            !reply.is_accepted;
                          return (
                            <div
                              key={reply.id}
                              className={`zd-comm-reply-item ${reply.is_accepted ? 'is-accepted' : ''}`}
                            >
                              <div className="zd-comm-card-top">
                                <AuthorBadge
                                  author={reply.author}
                                  subtitle={formatShortDate(reply.created_at)}
                                />
                                <div className="zd-comm-pill-row">
                                  {reply.is_accepted && (
                                    <span className="zd-comm-pill zd-comm-pill--emerald">
                                      <CheckCircle2 size={11} />
                                      <span>Accepted Solution</span>
                                    </span>
                                  )}
                                  {canAccept && (
                                    <button
                                      type="button"
                                      className="zd-comm-btn zd-comm-btn--sm"
                                      onClick={() => handleAcceptSolution(post, reply.id)}
                                    >
                                      <CheckCircle2 size={12} />
                                      <span>Accept Solution</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="zd-comm-card-body">{reply.body_md}</p>
                            </div>
                          );
                        })
                      )}

                      <div className="zd-comm-reply-form">
                        <input
                          type="text"
                          className="zd-comm-input"
                          placeholder="Write a helpful reply..."
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              void handleSendReply(post);
                            }
                          }}
                        />
                        <button
                          type="button"
                          disabled={sendingReply || replyDraft.trim().length < 2}
                          className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                          onClick={() => handleSendReply(post)}
                        >
                          <Send size={12} />
                          <span>Reply</span>
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Right: Project Showcases */}
        <div className="zd-comm-column">
          <div className="zd-comm-section-head">
            <h2 className="zd-comm-section-title">
              <Code2 size={16} color="#34d399" />
              <span>Project Showcases ({filteredProjects.length})</span>
            </h2>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="zd-comm-empty">
              No project showcases yet. Click &ldquo;+ Ship Project&rdquo; to publish your repo and live demo.
            </div>
          ) : (
            filteredProjects.map((proj) => (
              <article key={proj.id} className="zd-comm-card">
                <div className="zd-comm-card-top">
                  <AuthorBadge
                    author={proj.author}
                    subtitle={formatShortDate(proj.created_at)}
                  />
                  <div className="zd-comm-pill-row">
                    <span className="zd-comm-pill">{proj.difficulty}</span>
                    {proj.looking_for_review && (
                      <span className="zd-comm-pill zd-comm-pill--emerald">
                        Looking for Review
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="zd-comm-card-title">{proj.title}</h3>
                  <p className="zd-comm-card-tagline" style={{ marginTop: 4 }}>
                    {proj.tagline}
                  </p>
                  <p className="zd-comm-card-body" style={{ marginTop: 6 }}>
                    {proj.description}
                  </p>
                </div>

                {proj.tech_stack.length > 0 && (
                  <div className="zd-comm-tags">
                    {proj.tech_stack.map((tech) => (
                      <span key={tech} className="zd-comm-tag">
                        {tech}
                      </span>
                    ))}
                  </div>
                )}

                <div className="zd-comm-card-foot">
                  <button
                    type="button"
                    className={`zd-comm-upvote-btn ${proj.user_has_upvoted ? 'is-upvoted' : ''}`}
                    onClick={() => onToggleUpvote('project', proj.id)}
                  >
                    <ArrowBigUp size={15} />
                    <span>{proj.upvotes_count}</span>
                  </button>

                  <div className="zd-comm-pill-row">
                    <a
                      href={proj.repo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="zd-comm-btn zd-comm-btn--sm"
                    >
                      <span>GitHub</span>
                      <ExternalLink size={11} />
                    </a>
                    {proj.demo_url && (
                      <a
                        href={proj.demo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="zd-comm-btn zd-comm-btn--sm"
                      >
                        <span>Demo</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                    <button
                      type="button"
                      className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                      onClick={() => onOpenCodeReview(proj)}
                    >
                      <ShieldCheck size={12} />
                      <span>Review ({proj.reviews_count})</span>
                    </button>
                    <PulseVaultBookmarkBtn
                      id={proj.id}
                      itemType="showcase"
                      title={proj.title}
                      summary={proj.tagline}
                      contentMd={`# ${proj.title}\n\n${proj.tagline}\n\n${proj.description}\n\n- **Repo:** ${proj.repo_url}${proj.demo_url ? `\n- **Demo:** ${proj.demo_url}` : ''}`}
                      tags={['community', 'showcase', ...proj.tech_stack]}
                    />
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

