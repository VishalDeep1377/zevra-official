export interface CommunityItem {
  id: string;
  workspaceId: string;
  title: string;
  createdAt: string;
}

export type CommunityTabKey =
  | 'pulse'
  | 'squads'
  | 'mentors'
  | 'arena'
  | 'career';

/** Section keys used by independent App Router sub-routes */
export type CommunitySectionKey =
  | 'pulse'
  | 'squads'
  | 'mentors'
  | 'arena'
  | 'studio';

export type ProjectDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type PostType = 'ship_log' | 'discussion' | 'question';
export type UpvoteTargetType = 'project' | 'post';
export type EventType = 'club_event' | 'hackathon' | 'innovation_challenge';
export type EventStatus = 'draft' | 'active' | 'completed' | 'cancelled';
export type EventSubmissionStatus = 'submitted' | 'under_review' | 'verified' | 'rejected';

export interface CommunityAuthor {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string | null;
  member_number: number | null;
  role: 'member' | 'mentor' | 'admin';
}

export interface CommunityProject {
  id: string;
  author_id: string;
  title: string;
  tagline: string;
  description: string;
  repo_url: string;
  demo_url: string | null;
  tech_stack: string[];
  difficulty: ProjectDifficulty;
  looking_for_review: boolean;
  upvotes_count: number;
  created_at: string;
  author: CommunityAuthor;
  user_has_upvoted: boolean;
  reviews_count: number;
}

export interface CommunityPost {
  id: string;
  author_id: string;
  project_id: string | null;
  post_type: PostType;
  title: string;
  body_md: string;
  tags: string[];
  accepted_reply_id: string | null;
  upvotes_count: number;
  created_at: string;
  author: CommunityAuthor;
  project_title?: string | null;
  replies_count: number;
  user_has_upvoted: boolean;
}

export interface CommunityReply {
  id: string;
  post_id: string;
  author_id: string;
  body_md: string;
  is_accepted: boolean;
  created_at: string;
  author: CommunityAuthor;
}

export interface CommunityCodeReview {
  id: string;
  project_id: string;
  reviewer_id: string;
  architecture_score: number;
  security_notes: string;
  performance_notes: string;
  actionable_fix_md: string;
  status: 'pending' | 'completed';
  created_at: string;
  reviewer: CommunityAuthor;
  project?: {
    id: string;
    title: string;
    repo_url: string;
  };
}

export interface CommunityStats {
  projectsCount: number;
  postsCount: number;
  reviewsCount: number;
  solvedQuestionsCount: number;
  openSquadsCount: number;
  mentorsCount: number;
  eventsCount: number;
  badgesCount: number;
}

export type CollabListingStatus = 'open' | 'filled' | 'closed';
export type CollabRequestStatus = 'pending' | 'accepted' | 'declined';
export type MentorshipRequestStatus = 'pending' | 'accepted' | 'declined' | 'completed';
export type MatchmakerMode = 'find_team' | 'find_project';

export interface CommunityCollabRequest {
  id: string;
  listing_id: string;
  applicant_id: string;
  role_applied: string;
  pitch_md: string;
  ai_match_score: number | null;
  status: CollabRequestStatus;
  created_at: string;
  applicant: CommunityAuthor;
  listing_title?: string;
}

export interface CommunityCollabListing {
  id: string;
  creator_id: string;
  project_id: string | null;
  title: string;
  summary: string;
  roles_needed: string[];
  required_skills: string[];
  spots_total: number;
  spots_filled: number;
  status: CollabListingStatus;
  created_at: string;
  creator: CommunityAuthor;
  project_title?: string | null;
  applicants_count: number;
  user_request?: CommunityCollabRequest | null;
}

export interface CommunityMentor {
  user_id: string;
  domains: string[];
  bio_md: string;
  max_mentees: number;
  active_mentees: number;
  is_available: boolean;
  profile: CommunityAuthor;
}

export interface CommunityMentorshipRequest {
  id: string;
  mentor_id: string;
  mentee_id: string;
  topic: string;
  goal_md: string;
  status: MentorshipRequestStatus;
  created_at: string;
  mentor?: CommunityAuthor;
  mentee?: CommunityAuthor;
}

export interface MatchmakerMatch {
  id: string;
  kind: 'collab_listing' | 'project';
  title: string;
  summary: string;
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  reason: string;
  rolesNeeded?: string[];
  spotsRemaining?: number;
  difficulty?: ProjectDifficulty;
  repoUrl?: string;
  author: CommunityAuthor;
}

// ── Arena: Events, Submissions & Verified Badges ──────────────────────────────

export interface CommunityEvent {
  id: string;
  host_id: string;
  title: string;
  event_type: EventType;
  problem_brief_md: string;
  tech_tags: string[];
  starts_at: string;
  ends_at: string;
  badge_reward_slug: string | null;
  status: EventStatus;
  created_at: string;
  host: CommunityAuthor;
  submissions_count: number;
  participants_count: number;
  user_submission?: CommunityEventSubmission | null;
}

export interface CommunityEventSubmission {
  id: string;
  event_id: string;
  user_id: string;
  team_name: string | null;
  repo_url: string;
  demo_url: string | null;
  notes_md: string | null;
  status: EventSubmissionStatus;
  verified: boolean;
  score: number | null;
  created_at: string;
  author?: CommunityAuthor;
  event_title?: string;
}

export interface CommunityVerifiedBadge {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  description: string | null;
  event_id: string | null;
  submission_id: string | null;
  minted_at: string;
  event_title?: string | null;
}

// ── Career Studio: Audits, Mock Interviews & Coding Drills ────────────────────

export type SkillGapPriority = 'high' | 'medium' | 'low';

export interface CareerSkillGap {
  skill: string;
  priority: SkillGapPriority;
  gapReason: string;
  actionStep: string;
}

export interface CareerRecommendedRole {
  role: string;
  matchScore: number;
  reason: string;
}

export interface CareerRecommendedProject {
  title: string;
  stack: string[];
  impact: string;
  closesGaps: string[];
}

export interface CommunityCareerReport {
  id: string;
  user_id: string;
  target_role: string;
  resume_summary: string;
  portfolio_score: number;
  skill_gaps: CareerSkillGap[];
  portfolio_improvements: string[];
  recommended_roles: CareerRecommendedRole[];
  recommended_projects: CareerRecommendedProject[];
  roadmap_md: string;
  created_at: string;
}

export type InterviewRoundType = 'technical' | 'system_design' | 'behavioral';

export interface MockInterviewQuestion {
  id: string;
  question: string;
  focusArea: string;
  hints: string[];
}

export interface MockInterviewEvaluation {
  score: number;
  strengths: string[];
  gaps: string[];
  idealSampleAnswer: string;
}

export type CodingDrillDifficulty = 'easy' | 'medium' | 'hard';

export interface CodingDrillProblem {
  title: string;
  difficulty: CodingDrillDifficulty;
  topic: string;
  promptMd: string;
  constraints: string[];
  examples: Array<{ input: string; output: string; explanation?: string }>;
  starterCode: string;
}

export interface CodingDrillEvaluation {
  passed: boolean;
  score: number;
  timeComplexity: string;
  spaceComplexity: string;
  edgeCasesMissed: string[];
  feedbackMd: string;
}

export interface CommunityBootstrapData {
  migrated: boolean;
  projects: CommunityProject[];
  posts: CommunityPost[];
  reviews: CommunityCodeReview[];
  collabListings: CommunityCollabListing[];
  collabRequests: CommunityCollabRequest[];
  mentors: CommunityMentor[];
  mentorshipRequests: CommunityMentorshipRequest[];
  events: CommunityEvent[];
  userSubmissions: CommunityEventSubmission[];
  verifiedBadges: CommunityVerifiedBadge[];
  careerReports: CommunityCareerReport[];
  stats: CommunityStats;
  currentUserId: string;
}
