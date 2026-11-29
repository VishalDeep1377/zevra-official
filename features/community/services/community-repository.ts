import type { User } from '@supabase/supabase-js';
import { ensureUserProfile } from '@/features/intelligence/services/repository';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type {
  CollabListingStatus,
  CollabRequestStatus,
  CommunityAuthor,
  CommunityBootstrapData,
  CommunityCareerReport,
  CommunityCodeReview,
  CommunityCollabListing,
  CommunityCollabRequest,
  CommunityEvent,
  CommunityEventSubmission,
  CommunityMentor,
  CommunityMentorshipRequest,
  CommunityPost,
  CommunityProject,
  CommunityReply,
  CommunityVerifiedBadge,
  EventStatus,
  EventSubmissionStatus,
  EventType,
  MentorshipRequestStatus,
  PostType,
  ProjectDifficulty,
} from '../types';

const AUTHOR_SELECT = 'id, username, full_name, avatar_url, member_number, role';

function fallbackAuthor(id: string): CommunityAuthor {
  return {
    id,
    username: `builder-${id.slice(0, 6)}`,
    full_name: 'ZEVRA Builder',
    avatar_url: null,
    member_number: null,
    role: 'member',
  };
}

function normalizeAuthor(row: Record<string, unknown> | undefined, id: string): CommunityAuthor {
  if (!row) return fallbackAuthor(id);
  return {
    id: String(row.id ?? id),
    username: String(row.username ?? `builder-${id.slice(0, 6)}`),
    full_name: String(row.full_name ?? '').trim() || 'ZEVRA Builder',
    avatar_url: (row.avatar_url as string | null) ?? null,
    member_number:
      row.member_number !== null && row.member_number !== undefined
        ? Number(row.member_number)
        : null,
    role: (row.role as CommunityAuthor['role']) ?? 'member',
  };
}

async function fetchAuthorsMap(
  userIds: string[]
): Promise<Map<string, CommunityAuthor>> {
  const map = new Map<string, CommunityAuthor>();
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return map;

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from('profiles')
      .select(AUTHOR_SELECT)
      .in('id', uniqueIds);

    for (const row of data ?? []) {
      const id = String(row.id);
      map.set(id, normalizeAuthor(row as Record<string, unknown>, id));
    }
  } catch {
    // Non-fatal
  }

  return map;
}

export async function logCommunityActivityNonFatal(params: {
  user: User;
  action: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await ensureUserProfile(params.user);
    const supabase = await createClient();
    const { data: ws } = await supabase
      .from('workspaces')
      .select('id')
      .eq('owner_id', params.user.id)
      .order('is_default', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!ws?.id) return;

    await supabase.from('pillar_activity_logs').insert({
      user_id: params.user.id,
      workspace_id: ws.id,
      pillar_key: 'community',
      action: params.action,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Non-fatal
  }
}

export async function loadCommunityBootstrap(
  userId: string
): Promise<CommunityBootstrapData> {
  try {
    const supabase = await createClient();

    const [
      projectsRes,
      postsRes,
      reviewsRes,
      upvotesRes,
      collabListingsRes,
      collabRequestsRes,
      mentorsRes,
      mentorshipRequestsRes,
      eventsRes,
      userSubmissionsRes,
      verifiedBadgesRes,
      careerReportsRes,
    ] = await Promise.all([
      supabase
        .from('community_projects')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('community_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('community_code_reviews')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('community_upvotes')
        .select('target_type, target_id')
        .eq('user_id', userId),
      supabase
        .from('community_collab_listings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('community_collab_requests')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('community_mentors')
        .select('*')
        .order('is_available', { ascending: false })
        .limit(50),
      supabase
        .from('community_mentorship_requests')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(80),
      supabase
        .from('community_events')
        .select('*')
        .in('status', ['active', 'completed'])
        .order('starts_at', { ascending: false })
        .limit(30),
      supabase
        .from('community_event_submissions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('community_verified_badges')
        .select('*')
        .eq('user_id', userId)
        .order('minted_at', { ascending: false }),
      supabase
        .from('community_career_reports')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    if (
      projectsRes.error?.code === '42P01' ||
      postsRes.error?.code === '42P01' ||
      reviewsRes.error?.code === '42P01'
    ) {
      return {
        migrated: false,
        projects: [],
        posts: [],
        reviews: [],
        collabListings: [],
        collabRequests: [],
        mentors: [],
        mentorshipRequests: [],
        events: [],
        userSubmissions: [],
        verifiedBadges: [],
        careerReports: [],
        stats: {
          projectsCount: 0,
          postsCount: 0,
          reviewsCount: 0,
          solvedQuestionsCount: 0,
          openSquadsCount: 0,
          mentorsCount: 0,
          eventsCount: 0,
          badgesCount: 0,
        },
        currentUserId: userId,
      };
    }

    const rawProjects = projectsRes.data ?? [];
    const rawPosts = postsRes.data ?? [];
    const rawReviews = reviewsRes.data ?? [];
    const userUpvotes = upvotesRes.data ?? [];
    const rawCollabListings = collabListingsRes.data ?? [];
    const rawCollabRequests = collabRequestsRes.data ?? [];
    const rawMentors = mentorsRes.data ?? [];
    const rawMentorshipRequests = mentorshipRequestsRes.data ?? [];
    const rawEvents = eventsRes?.data ?? [];
    const rawUserSubmissions = userSubmissionsRes?.data ?? [];
    const rawVerifiedBadges = verifiedBadgesRes?.data ?? [];
    const rawCareerReports = careerReportsRes?.data ?? [];

    const postIds = rawPosts.map((p) => String(p.id));
    const replyCounts = new Map<string, number>();
    if (postIds.length > 0) {
      const { data: replyRows } = await supabase
        .from('community_replies')
        .select('post_id')
        .in('post_id', postIds);
      for (const r of replyRows ?? []) {
        const pid = String(r.post_id);
        replyCounts.set(pid, (replyCounts.get(pid) ?? 0) + 1);
      }
    }

    const reviewCountsByProject = new Map<string, number>();
    for (const rev of rawReviews) {
      const pid = String(rev.project_id);
      reviewCountsByProject.set(pid, (reviewCountsByProject.get(pid) ?? 0) + 1);
    }

    const authorIds: string[] = [
      ...rawProjects.map((p) => String(p.author_id)),
      ...rawPosts.map((p) => String(p.author_id)),
      ...rawReviews.map((r) => String(r.reviewer_id)),
      ...rawCollabListings.map((l) => String(l.creator_id)),
      ...rawCollabRequests.map((r) => String(r.applicant_id)),
      ...rawMentors.map((m) => String(m.user_id)),
      ...rawMentorshipRequests.flatMap((r) => [String(r.mentor_id), String(r.mentee_id)]),
      ...rawEvents.map((e) => String(e.host_id)),
    ];
    const authorsMap = await fetchAuthorsMap(authorIds);

    const upvotedProjects = new Set(
      userUpvotes
        .filter((u) => u.target_type === 'project')
        .map((u) => String(u.target_id))
    );
    const upvotedPosts = new Set(
      userUpvotes
        .filter((u) => u.target_type === 'post')
        .map((u) => String(u.target_id))
    );

    const projectMap = new Map<string, { id: string; title: string; repo_url: string }>();
    const projects: CommunityProject[] = rawProjects.map((row) => {
      const id = String(row.id);
      const authorId = String(row.author_id);
      projectMap.set(id, {
        id,
        title: String(row.title),
        repo_url: String(row.repo_url),
      });
      return {
        id,
        author_id: authorId,
        title: String(row.title),
        tagline: String(row.tagline),
        description: String(row.description),
        repo_url: String(row.repo_url),
        demo_url: (row.demo_url as string | null) ?? null,
        tech_stack: Array.isArray(row.tech_stack) ? row.tech_stack.map(String) : [],
        difficulty: (row.difficulty as ProjectDifficulty) ?? 'intermediate',
        looking_for_review: Boolean(row.looking_for_review),
        upvotes_count: Number(row.upvotes_count ?? 0),
        created_at: String(row.created_at),
        author: authorsMap.get(authorId) ?? fallbackAuthor(authorId),
        user_has_upvoted: upvotedProjects.has(id),
        reviews_count: reviewCountsByProject.get(id) ?? 0,
      };
    });

    const posts: CommunityPost[] = rawPosts.map((row) => {
      const id = String(row.id);
      const authorId = String(row.author_id);
      const projectId = (row.project_id as string | null) ?? null;
      return {
        id,
        author_id: authorId,
        project_id: projectId,
        post_type: (row.post_type as PostType) ?? 'discussion',
        title: String(row.title),
        body_md: String(row.body_md),
        tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
        accepted_reply_id: (row.accepted_reply_id as string | null) ?? null,
        upvotes_count: Number(row.upvotes_count ?? 0),
        created_at: String(row.created_at),
        author: authorsMap.get(authorId) ?? fallbackAuthor(authorId),
        project_title: projectId ? projectMap.get(projectId)?.title ?? null : null,
        replies_count: replyCounts.get(id) ?? 0,
        user_has_upvoted: upvotedPosts.has(id),
      };
    });

    const reviews: CommunityCodeReview[] = rawReviews.map((row) => {
      const projectId = String(row.project_id);
      const reviewerId = String(row.reviewer_id);
      return {
        id: String(row.id),
        project_id: projectId,
        reviewer_id: reviewerId,
        architecture_score: Number(row.architecture_score ?? 8),
        security_notes: String(row.security_notes ?? ''),
        performance_notes: String(row.performance_notes ?? ''),
        actionable_fix_md: String(row.actionable_fix_md ?? ''),
        status: (row.status as 'pending' | 'completed') ?? 'completed',
        created_at: String(row.created_at),
        reviewer: authorsMap.get(reviewerId) ?? fallbackAuthor(reviewerId),
        project: projectMap.get(projectId),
      };
    });

    const solvedQuestionsCount = posts.filter(
      (p) => p.post_type === 'question' && Boolean(p.accepted_reply_id)
    ).length;

    const applicantCountByListing = new Map<string, number>();
    const listingIds = rawCollabListings.map((l) => String(l.id));
    if (listingIds.length > 0) {
      try {
        const admin = createAdminClient();
        const { data: countRows } = await admin
          .from('community_collab_requests')
          .select('listing_id')
          .in('listing_id', listingIds);
        for (const row of countRows ?? []) {
          const lid = String(row.listing_id);
          applicantCountByListing.set(lid, (applicantCountByListing.get(lid) ?? 0) + 1);
        }
      } catch {
        for (const r of rawCollabRequests) {
          const lid = String(r.listing_id);
          applicantCountByListing.set(lid, (applicantCountByListing.get(lid) ?? 0) + 1);
        }
      }
    }

    const listingTitleMap = new Map<string, string>();
    for (const row of rawCollabListings) {
      listingTitleMap.set(String(row.id), String(row.title));
    }

    const collabRequests: CommunityCollabRequest[] = rawCollabRequests.map((row) => {
      const applicantId = String(row.applicant_id);
      const listingId = String(row.listing_id);
      return {
        id: String(row.id),
        listing_id: listingId,
        applicant_id: applicantId,
        role_applied: String(row.role_applied),
        pitch_md: String(row.pitch_md),
        ai_match_score:
          row.ai_match_score !== null && row.ai_match_score !== undefined
            ? Number(row.ai_match_score)
            : null,
        status: (row.status as CollabRequestStatus) ?? 'pending',
        created_at: String(row.created_at),
        applicant: authorsMap.get(applicantId) ?? fallbackAuthor(applicantId),
        listing_title: listingTitleMap.get(listingId),
      };
    });

    const userRequestByListing = new Map<string, CommunityCollabRequest>();
    for (const req of collabRequests) {
      if (req.applicant_id === userId) {
        userRequestByListing.set(req.listing_id, req);
      }
    }

    const collabListings: CommunityCollabListing[] = rawCollabListings.map((row) => {
      const id = String(row.id);
      const creatorId = String(row.creator_id);
      const projectId = (row.project_id as string | null) ?? null;
      return {
        id,
        creator_id: creatorId,
        project_id: projectId,
        title: String(row.title),
        summary: String(row.summary),
        roles_needed: Array.isArray(row.roles_needed) ? row.roles_needed.map(String) : [],
        required_skills: Array.isArray(row.required_skills)
          ? row.required_skills.map(String)
          : [],
        spots_total: Number(row.spots_total ?? 3),
        spots_filled: Number(row.spots_filled ?? 1),
        status: (row.status as CollabListingStatus) ?? 'open',
        created_at: String(row.created_at),
        creator: authorsMap.get(creatorId) ?? fallbackAuthor(creatorId),
        project_title: projectId ? projectMap.get(projectId)?.title ?? null : null,
        applicants_count: applicantCountByListing.get(id) ?? 0,
        user_request: userRequestByListing.get(id) ?? null,
      };
    });

    const mentors: CommunityMentor[] = rawMentors.map((row) => {
      const uid = String(row.user_id);
      return {
        user_id: uid,
        domains: Array.isArray(row.domains) ? row.domains.map(String) : [],
        bio_md: String(row.bio_md ?? ''),
        max_mentees: Number(row.max_mentees ?? 3),
        active_mentees: Number(row.active_mentees ?? 0),
        is_available: Boolean(row.is_available),
        profile: authorsMap.get(uid) ?? fallbackAuthor(uid),
      };
    });

    const mentorshipRequests: CommunityMentorshipRequest[] = rawMentorshipRequests.map((row) => {
      const mentorId = String(row.mentor_id);
      const menteeId = String(row.mentee_id);
      return {
        id: String(row.id),
        mentor_id: mentorId,
        mentee_id: menteeId,
        topic: String(row.topic),
        goal_md: String(row.goal_md),
        status: (row.status as MentorshipRequestStatus) ?? 'pending',
        created_at: String(row.created_at),
        mentor: authorsMap.get(mentorId) ?? fallbackAuthor(mentorId),
        mentee: authorsMap.get(menteeId) ?? fallbackAuthor(menteeId),
      };
    });

    const openSquadsCount = collabListings.filter((l) => l.status === 'open').length;
    const mentorsCount = mentors.filter((m) => m.is_available).length;

    // ── Arena: Events, Submissions & Verified Badges ─────────────────────────
    // Fetch submission counts per event from admin client for accuracy
    const eventIds = rawEvents.map((e) => String(e.id));
    const submissionCountByEvent = new Map<string, number>();
    if (eventIds.length > 0) {
      try {
        const admin = createAdminClient();
        const { data: subRows } = await admin
          .from('community_event_submissions')
          .select('event_id, user_id')
          .in('event_id', eventIds);
        for (const row of subRows ?? []) {
          const eid = String(row.event_id);
          submissionCountByEvent.set(eid, (submissionCountByEvent.get(eid) ?? 0) + 1);
        }
      } catch {
        // non-fatal
      }
    }

    // Build user submission map keyed by event_id for fast lookup
    const userSubmissionByEvent = new Map<string, CommunityEventSubmission>();
    const userSubmissions: CommunityEventSubmission[] = rawUserSubmissions.map((row) => {
      const sub: CommunityEventSubmission = {
        id: String(row.id),
        event_id: String(row.event_id),
        user_id: String(row.user_id),
        team_name: (row.team_name as string | null) ?? null,
        repo_url: String(row.repo_url ?? ''),
        demo_url: (row.demo_url as string | null) ?? null,
        notes_md: (row.notes_md as string | null) ?? null,
        status: (row.status as EventSubmissionStatus) ?? 'submitted',
        verified: Boolean(row.verified),
        score: row.score !== null && row.score !== undefined ? Number(row.score) : null,
        created_at: String(row.created_at),
      };
      userSubmissionByEvent.set(sub.event_id, sub);
      return sub;
    });

    const events: CommunityEvent[] = rawEvents.map((row) => {
      const id = String(row.id);
      const hostId = String(row.host_id);
      const totalSubs = submissionCountByEvent.get(id) ?? 0;
      return {
        id,
        host_id: hostId,
        title: String(row.title),
        event_type: (row.event_type as EventType) ?? 'club_event',
        problem_brief_md: String(row.problem_brief_md ?? ''),
        tech_tags: Array.isArray(row.tech_tags) ? row.tech_tags.map(String) : [],
        starts_at: String(row.starts_at),
        ends_at: String(row.ends_at),
        badge_reward_slug: (row.badge_reward_slug as string | null) ?? null,
        status: (row.status as EventStatus) ?? 'active',
        created_at: String(row.created_at),
        host: authorsMap.get(hostId) ?? fallbackAuthor(hostId),
        submissions_count: totalSubs,
        participants_count: totalSubs, // 1:1 user to submission
        user_submission: userSubmissionByEvent.get(id) ?? null,
      };
    });

    const verifiedBadges: CommunityVerifiedBadge[] = rawVerifiedBadges.map((row) => ({
      id: String(row.id),
      user_id: String(row.user_id),
      slug: String(row.slug),
      name: String(row.name),
      description: (row.description as string | null) ?? null,
      event_id: (row.event_id as string | null) ?? null,
      submission_id: (row.submission_id as string | null) ?? null,
      minted_at: String(row.minted_at ?? row.created_at),
    }));

    const careerReports: CommunityCareerReport[] = rawCareerReports.map((row) =>
      normalizeCareerReportRow(row as Record<string, unknown>)
    );

    return {
      migrated: true,
      projects,
      posts,
      reviews,
      collabListings,
      collabRequests,
      mentors,
      mentorshipRequests,
      events,
      userSubmissions,
      verifiedBadges,
      careerReports,
      stats: {
        projectsCount: projects.length,
        postsCount: posts.length,
        reviewsCount: reviews.length,
        solvedQuestionsCount,
        openSquadsCount,
        mentorsCount,
        eventsCount: events.length,
        badgesCount: verifiedBadges.length,
      },
      currentUserId: userId,
    };
  } catch {
    return {
      migrated: false,
      projects: [],
      posts: [],
      reviews: [],
      collabListings: [],
      collabRequests: [],
      mentors: [],
      mentorshipRequests: [],
      events: [],
      userSubmissions: [],
      verifiedBadges: [],
      careerReports: [],
      stats: {
        projectsCount: 0,
        postsCount: 0,
        reviewsCount: 0,
        solvedQuestionsCount: 0,
        openSquadsCount: 0,
        mentorsCount: 0,
        eventsCount: 0,
        badgesCount: 0,
      },
      currentUserId: userId,
    };
  }
}

export async function getRepliesForPost(postId: string): Promise<CommunityReply[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('community_replies')
    .select('*')
    .eq('post_id', postId)
    .order('is_accepted', { ascending: false })
    .order('created_at', { ascending: true });

  if (error || !data) return [];

  const authorsMap = await fetchAuthorsMap(data.map((r) => String(r.author_id)));
  return data.map((row) => {
    const authorId = String(row.author_id);
    return {
      id: String(row.id),
      post_id: String(row.post_id),
      author_id: authorId,
      body_md: String(row.body_md),
      is_accepted: Boolean(row.is_accepted),
      created_at: String(row.created_at),
      author: authorsMap.get(authorId) ?? fallbackAuthor(authorId),
    };
  });
}

export async function getAuthorById(userId: string): Promise<CommunityAuthor> {
  const map = await fetchAuthorsMap([userId]);
  return map.get(userId) ?? fallbackAuthor(userId);
}

const CAREER_META_REGEX = /\n?<!--\s*zevra-career-meta:([\s\S]*?)-->\s*$/;

export function encodeCareerRoadmapWithMeta(
  roadmapMd: string,
  meta: { portfolioScore: number; portfolioImprovements: string[] }
): string {
  const cleanMd = roadmapMd.replace(CAREER_META_REGEX, '').trim();
  const payload = JSON.stringify({
    portfolioScore: meta.portfolioScore,
    portfolioImprovements: meta.portfolioImprovements,
  });
  return `${cleanMd}\n\n<!-- zevra-career-meta:${payload} -->`;
}

export function normalizeCareerReportRow(
  row: Record<string, unknown>
): CommunityCareerReport {
  const rawRoadmap = String(row.roadmap_md ?? '');
  let portfolioScore = 72;
  let portfolioImprovements: string[] = [];
  let cleanRoadmap = rawRoadmap;

  const metaMatch = rawRoadmap.match(CAREER_META_REGEX);
  if (metaMatch) {
    cleanRoadmap = rawRoadmap.replace(CAREER_META_REGEX, '').trim();
    try {
      const parsed = JSON.parse(metaMatch[1]) as {
        portfolioScore?: number;
        portfolioImprovements?: string[];
      };
      if (typeof parsed.portfolioScore === 'number') {
        portfolioScore = Math.max(0, Math.min(100, Math.round(parsed.portfolioScore)));
      }
      if (Array.isArray(parsed.portfolioImprovements)) {
        portfolioImprovements = parsed.portfolioImprovements.map(String);
      }
    } catch {
      // ignore malformed meta comment
    }
  }

  return {
    id: String(row.id),
    user_id: String(row.user_id),
    target_role: String(row.target_role ?? ''),
    resume_summary: String(row.resume_summary ?? ''),
    portfolio_score: portfolioScore,
    skill_gaps: Array.isArray(row.skill_gaps)
      ? (row.skill_gaps as CommunityCareerReport['skill_gaps'])
      : [],
    portfolio_improvements: portfolioImprovements,
    recommended_roles: Array.isArray(row.recommended_roles)
      ? (row.recommended_roles as CommunityCareerReport['recommended_roles'])
      : [],
    recommended_projects: Array.isArray(row.recommended_projects)
      ? (row.recommended_projects as CommunityCareerReport['recommended_projects'])
      : [],
    roadmap_md: cleanRoadmap,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}
