import { z } from 'zod';

const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Must be a valid http:// or https:// URL.' }
  );

export const CreateProjectSchema = z
  .object({
    kind: z.literal('project'),
    title: z.string().trim().min(2).max(120),
    tagline: z.string().trim().min(2).max(180),
    description: z.string().trim().min(10).max(4000),
    repo_url: httpUrlSchema,
    demo_url: z
      .union([httpUrlSchema, z.literal(''), z.null()])
      .optional()
      .transform((v) => (v && v.trim() ? v.trim() : null)),
    tech_stack: z
      .array(z.string().trim().min(1).max(32))
      .max(12)
      .default([]),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
    looking_for_review: z.boolean().default(false),
  })
  .strict();

export const CreatePostSchema = z
  .object({
    kind: z.literal('post'),
    post_type: z.enum(['ship_log', 'discussion', 'question']),
    title: z.string().trim().min(3).max(160),
    body_md: z.string().trim().min(5).max(6000),
    tags: z.array(z.string().trim().min(1).max(32)).max(10).default([]),
    project_id: z.string().uuid().optional().nullable(),
  })
  .strict();

export const CreateFeedItemSchema = z.discriminatedUnion('kind', [
  CreateProjectSchema,
  CreatePostSchema,
]);

export const CreateReplySchema = z
  .object({
    post_id: z.string().uuid(),
    body_md: z.string().trim().min(2).max(4000),
  })
  .strict();

export const AcceptReplySchema = z
  .object({
    post_id: z.string().uuid(),
    reply_id: z.string().uuid(),
  })
  .strict();

export const CreateCodeReviewSchema = z
  .object({
    project_id: z.string().uuid(),
    architecture_score: z.coerce.number().int().min(1).max(10),
    security_notes: z.string().trim().min(3).max(2000),
    performance_notes: z.string().trim().min(3).max(2000),
    actionable_fix_md: z.string().trim().min(3).max(4000),
  })
  .strict();

export const ToggleUpvoteSchema = z
  .object({
    target_type: z.enum(['project', 'post']),
    target_id: z.string().uuid(),
  })
  .strict();

export const CreateCollabListingSchema = z
  .object({
    title: z.string().trim().min(3).max(140),
    summary: z.string().trim().min(10).max(2000),
    project_id: z.string().uuid().optional().nullable(),
    roles_needed: z.array(z.string().trim().min(1).max(60)).min(1).max(10),
    required_skills: z.array(z.string().trim().min(1).max(40)).min(1).max(15),
    spots_total: z.coerce.number().int().min(1).max(20).default(3),
  })
  .strict();

export const ApplyCollabSchema = z
  .object({
    action: z.literal('apply').optional().default('apply'),
    listing_id: z.string().uuid(),
    role_applied: z.string().trim().min(2).max(80),
    pitch_md: z.string().trim().min(10).max(2000),
    ai_match_score: z.coerce.number().int().min(0).max(100).optional().nullable(),
  })
  .strict();

export const RespondCollabRequestSchema = z
  .object({
    action: z.literal('respond'),
    request_id: z.string().uuid(),
    decision: z.enum(['accepted', 'declined']),
  })
  .strict();

export const CollabMutationSchema = z.union([
  RespondCollabRequestSchema,
  ApplyCollabSchema,
]);

export const MatchmakerRequestSchema = z
  .object({
    mode: z.enum(['find_team', 'find_project']),
    focusQuery: z.string().trim().max(160).optional(),
  })
  .strict();

export const UpsertMentorProfileSchema = z
  .object({
    kind: z.literal('mentor_profile'),
    domains: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
    bio_md: z.string().trim().min(10).max(2000),
    max_mentees: z.coerce.number().int().min(1).max(15).default(3),
    is_available: z.boolean().default(true),
  })
  .strict();

export const CreateMentorshipRequestSchema = z
  .object({
    kind: z.literal('mentorship_request'),
    mentor_id: z.string().uuid(),
    topic: z.string().trim().min(3).max(140),
    goal_md: z.string().trim().min(10).max(2000),
  })
  .strict();

export const MentorPostSchema = z.discriminatedUnion('kind', [
  UpsertMentorProfileSchema,
  CreateMentorshipRequestSchema,
]);

export const RespondMentorshipRequestSchema = z
  .object({
    request_id: z.string().uuid(),
    status: z.enum(['accepted', 'declined', 'completed']),
  })
  .strict();

// ── Arena: Events & Submissions ───────────────────────────────────────────────

export const CreateEventSchema = z
  .object({
    action: z.literal('create_event'),
    title: z.string().trim().min(3).max(140),
    event_type: z.enum(['club_event', 'hackathon', 'innovation_challenge']),
    problem_brief_md: z.string().trim().min(10).max(8000),
    tech_tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
    starts_at: z.string().datetime({ offset: true }),
    ends_at: z.string().datetime({ offset: true }),
    badge_reward_slug: z.string().trim().min(2).max(60).optional().nullable(),
  })
  .strict();

export const SubmitEntrySchema = z
  .object({
    action: z.literal('submit_entry'),
    event_id: z.string().uuid(),
    team_name: z.string().trim().min(1).max(80).optional().nullable(),
    repo_url: z
      .string()
      .trim()
      .refine(
        (val) => {
          try {
            const p = new URL(val);
            return p.protocol === 'http:' || p.protocol === 'https:';
          } catch {
            return false;
          }
        },
        { message: 'Must be a valid http:// or https:// URL.' }
      ),
    demo_url: z
      .union([
        z
          .string()
          .trim()
          .refine(
            (val) => {
              if (!val) return true;
              try {
                const p = new URL(val);
                return p.protocol === 'http:' || p.protocol === 'https:';
              } catch {
                return false;
              }
            },
            { message: 'Must be a valid URL.' }
          ),
        z.literal(''),
        z.null(),
      ])
      .optional()
      .transform((v) => (v && v.trim() ? v.trim() : null)),
    notes_md: z.string().trim().max(4000).optional().nullable(),
  })
  .strict();

export const ArenaMutationSchema = z.discriminatedUnion('action', [
  CreateEventSchema,
  SubmitEntrySchema,
]);

export const VerifySubmissionSchema = z
  .object({
    submission_id: z.string().uuid(),
    score: z.coerce.number().int().min(0).max(100).optional(),
    use_ai_rubric: z.boolean().default(false),
  })
  .strict();

// ── Career Studio: Analyze, Mock Interview, Coding Drill, Export Vault ────────

export const CareerAnalyzeSchema = z
  .object({
    targetRole: z.string().trim().min(2).max(120),
    careerGoal: z.string().trim().max(400).optional(),
    resumeText: z.string().trim().max(20000).optional(),
    documentId: z.string().uuid().optional().nullable(),
  })
  .strict();

export const MockInterviewGenerateSchema = z
  .object({
    mode: z.literal('mock_interview'),
    action: z.literal('generate'),
    targetRole: z.string().trim().min(2).max(120),
    roundType: z.enum(['technical', 'system_design', 'behavioral']).default('technical'),
  })
  .strict();

export const MockInterviewEvaluateSchema = z
  .object({
    mode: z.literal('mock_interview'),
    action: z.literal('evaluate'),
    targetRole: z.string().trim().min(2).max(120),
    roundType: z.enum(['technical', 'system_design', 'behavioral']).default('technical'),
    question: z.string().trim().min(5).max(1500),
    answer: z.string().trim().min(5).max(8000),
  })
  .strict();

export const CodingDrillGenerateSchema = z
  .object({
    mode: z.literal('coding_drill'),
    action: z.literal('generate'),
    targetRole: z.string().trim().min(2).max(120),
    topic: z.string().trim().min(2).max(80).default('Arrays & Hashing'),
    difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  })
  .strict();

export const CodingDrillEvaluateSchema = z
  .object({
    mode: z.literal('coding_drill'),
    action: z.literal('evaluate'),
    problemTitle: z.string().trim().min(2).max(160),
    problemPrompt: z.string().trim().min(10).max(4000),
    language: z.string().trim().min(1).max(32).default('typescript'),
    code: z.string().trim().min(5).max(16000),
  })
  .strict();

export const CareerInterviewSchema = z.union([
  MockInterviewGenerateSchema,
  MockInterviewEvaluateSchema,
  CodingDrillGenerateSchema,
  CodingDrillEvaluateSchema,
]);

export const CareerExportVaultSchema = z
  .object({
    kind: z.enum(['roadmap', 'interview_scorecard']),
    title: z.string().trim().min(2).max(240),
    summary: z.string().trim().min(2).max(600),
    contentMd: z.string().trim().min(5).max(24000),
    tags: z.array(z.string().trim().min(1).max(40)).max(12).default(['career-studio']),
    reportId: z.string().uuid().optional().nullable(),
  })
  .strict();
