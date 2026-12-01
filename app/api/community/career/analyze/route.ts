import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { buildRateLimitHeaders, checkRateLimit } from '@/lib/ratelimit';
import { ensureUserProfile } from '@/features/intelligence/services/repository';
import { generateWithFreeTierRouter } from '@/features/intelligence/services/model-router';
import { getBuilderProfile } from '@/features/profile/services/profile-repository';
import { CareerAnalyzeSchema } from '@/features/community/schemas';
import {
  encodeCareerRoadmapWithMeta,
  logCommunityActivityNonFatal,
  normalizeCareerReportRow,
} from '@/features/community/services/community-repository';
import type {
  CareerRecommendedProject,
  CareerRecommendedRole,
  CareerSkillGap,
} from '@/features/community/types';

interface CareerAnalysisPayload {
  resumeSummary: string;
  portfolioScore: number;
  skillGaps: CareerSkillGap[];
  portfolioImprovements: string[];
  recommendedRoles: CareerRecommendedRole[];
  recommendedProjects: CareerRecommendedProject[];
  roadmapMd: string;
}

function buildDeterministicFallback(params: {
  targetRole: string;
  careerGoal?: string;
  resumeText: string;
  projectsCount: number;
  badgesCount: number;
  projectStacks: string[];
}): CareerAnalysisPayload {
  const stackSet = new Set(params.projectStacks.map((s) => s.toLowerCase()));
  const baseScore = Math.min(
    94,
    48 +
      params.projectsCount * 8 +
      params.badgesCount * 7 +
      (params.resumeText.length > 200 ? 12 : 4)
  );

  const skillGaps: CareerSkillGap[] = [
    {
      skill: 'Production System Design & Observability',
      priority: 'high',
      gapReason: `Competitive ${params.targetRole} candidates demonstrate measurable latency, error budgets, and telemetry in deployed apps.`,
      actionStep: 'Add structured logging, rate limiting, and latency benchmarks to your flagship ZEVRA project README.',
    },
    {
      skill: 'Automated Testing & CI/CD Gates',
      priority: 'medium',
      gapReason: 'Recruiters look for end-to-end smoke tests and type-safe API contracts.',
      actionStep: 'Add integration tests for your core API routes and badge/auth flows.',
    },
    {
      skill: stackSet.has('typescript') ? 'Distributed Caching & Queues' : 'TypeScript & Strict Schema Validation',
      priority: 'medium',
      gapReason: `Strong ${params.targetRole} portfolios pair clean schemas with resilient async workflows.`,
      actionStep: 'Ship a background job or Zod-validated API pipeline and publish a Build-in-Public Ship Log.',
    },
  ];

  const portfolioImprovements: string[] = [
    params.projectsCount > 0
      ? 'Request a 4-point Peer Code Review on your top shipped project to surface architecture and security notes.'
      : 'Ship at least 2 full-stack projects to ZEVRA Pulse with live demo URLs and architecture breakdowns.',
    params.badgesCount > 0
      ? 'Pin your verified ZEVRA Arena skill badges to your public /u/[username] Member ID Card.'
      : 'Enter an active ZEVRA Arena Hackathon or Innovation Challenge to mint a verified skill badge.',
    'Write a technical Ship Log comparing a real performance bottleneck you solved with before/after metrics.',
  ];

  const recommendedRoles: CareerRecommendedRole[] = [
    {
      role: params.targetRole,
      matchScore: baseScore,
      reason: `Aligned with your ${params.projectsCount} shipped project(s) and ${params.badgesCount} verified badge(s).`,
    },
    {
      role: 'Full-Stack Product Engineer',
      matchScore: Math.max(55, baseScore - 4),
      reason: 'Strong fit for builders shipping end-to-end Next.js, API, and database workflows.',
    },
    {
      role: 'Applied AI Systems Engineer',
      matchScore: Math.max(50, baseScore - 8),
      reason: 'Matches modern LLM orchestration, RAG, and evaluation-driven product building.',
    },
  ];

  const recommendedProjects: CareerRecommendedProject[] = [
    {
      title: `${params.targetRole} Flagship Case Study`,
      stack: ['TypeScript', 'Next.js', 'PostgreSQL', 'Redis'],
      impact: 'Demonstrates production architecture, auth, and measurable latency metrics.',
      closesGaps: ['Production System Design & Observability', 'Automated Testing & CI/CD Gates'],
    },
    {
      title: 'Real-Time Telemetry & Eval Harness',
      stack: ['Node.js', 'Zod', 'OpenTelemetry', 'Playwright'],
      impact: 'Proves engineering rigor with automated regression checks and clean dashboards.',
      closesGaps: ['Automated Testing & CI/CD Gates'],
    },
  ];

  const roadmapMd = [
    `## 4-Week Career Roadmap: ${params.targetRole}`,
    params.careerGoal ? `**Goal:** ${params.careerGoal}\n` : '',
    `### Week 1 — Audit & Flagship Polish`,
    `- Upgrade your top ZEVRA Pulse project with architecture diagrams, live demo, and API benchmarks.`,
    `- Request a 4-point Peer Code Review in Mentors & Reviews.`,
    ``,
    `### Week 2 — Close High-Priority Skill Gaps`,
    `- Implement observability, Zod validation, and integration smoke tests on your flagship repo.`,
    `- Publish a Build-in-Public Ship Log sharing concrete before/after metrics.`,
    ``,
    `### Week 3 — Arena Proof-of-Work & Mock Interviews`,
    `- Submit a solution to a ZEVRA Arena challenge to mint a verified skill badge onto your 3D Member ID.`,
    `- Complete 3 timed AI Mock Interviews (Technical, System Design, Behavioral) in Career Studio.`,
    ``,
    `### Week 4 — Applications & Targeted Outreach`,
    `- Share your public \`/u/[username]\` Builder Profile and Knowledge Vault case studies with hiring teams.`,
    `- Run daily Coding Practice Drills at medium/hard difficulty.`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    resumeSummary:
      params.resumeText.length > 40
        ? `Analyzed your resume (${params.resumeText.length} chars) alongside ${params.projectsCount} ZEVRA project(s) and ${params.badgesCount} verified badge(s) for ${params.targetRole}.`
        : `Audited your live ZEVRA portfolio (${params.projectsCount} project(s), ${params.badgesCount} verified badge(s)) against ${params.targetRole} benchmarks.`,
    portfolioScore: baseScore,
    skillGaps,
    portfolioImprovements,
    recommendedRoles,
    recommendedProjects,
    roadmapMd,
  };
}

// ── GET — List user's saved career reports ────────────────────────────────────

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit('dashboardApi', user.id);
    if (!rl.success) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rl.retryAfter}s.` },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }

    const { data, error } = await supabase
      .from('community_career_reports')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(15);

    if (error) {
      if (error.code === '42P01') {
        return NextResponse.json({ reports: [], migrated: false }, { status: 200 });
      }
      return NextResponse.json({ error: 'Failed to load career reports.' }, { status: 500 });
    }

    const reports = (data ?? []).map((row) =>
      normalizeCareerReportRow(row as Record<string, unknown>)
    );

    return NextResponse.json({ reports, migrated: true }, { status: 200 });
  } catch (err) {
    console.error('[career/analyze GET]', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

// ── POST — Run AI Resume + Live ZEVRA Portfolio Audit ─────────────────────────

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit('dashboardApi', user.id);
    if (!rl.success) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rl.retryAfter}s.` },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }

    await ensureUserProfile(user);

    const rawBody = await req.json().catch(() => null);
    const parsed = CareerAnalyzeSchema.safeParse(rawBody);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
      return NextResponse.json({ error: 'Validation failed.', details }, { status: 422 });
    }

    const { targetRole, careerGoal, documentId } = parsed.data;
    let resumeText = parsed.data.resumeText?.trim() ?? '';

    // Pull extracted text from intelligence_documents / chunks if documentId is provided
    if (documentId) {
      try {
        const { data: chunks } = await supabase
          .from('intelligence_document_chunks')
          .select('content')
          .eq('document_id', documentId)
          .eq('user_id', user.id)
          .order('chunk_index', { ascending: true })
          .limit(12);

        if (chunks && chunks.length > 0) {
          const docContent = chunks.map((c) => String(c.content)).join('\n\n');
          resumeText = resumeText ? `${resumeText}\n\n${docContent}` : docContent;
        } else {
          const { data: doc } = await supabase
            .from('intelligence_documents')
            .select('extracted_preview, file_name')
            .eq('id', documentId)
            .eq('user_id', user.id)
            .maybeSingle();
          if (doc?.extracted_preview) {
            resumeText = resumeText || String(doc.extracted_preview);
          }
        }
      } catch {
        // Non-fatal if document chunks unavailable
      }
    }

    // Load live BuilderProfile, shipped projects, and verified badges
    const [profile, projectsRes, badgesRes] = await Promise.all([
      getBuilderProfile(user),
      supabase
        .from('community_projects')
        .select('id, title, tagline, tech_stack, difficulty, upvotes_count')
        .eq('author_id', user.id)
        .order('created_at', { ascending: false })
        .limit(12),
      supabase
        .from('community_verified_badges')
        .select('slug, name, description')
        .eq('user_id', user.id)
        .limit(20),
    ]);

    const projects = projectsRes.data ?? [];
    const badges = badgesRes.data ?? [];
    const projectStacks = projects.flatMap((p) =>
      Array.isArray(p.tech_stack) ? p.tech_stack.map(String) : []
    );

    let analysis: CareerAnalysisPayload | null = null;

    try {
      const aiRes = await generateWithFreeTierRouter({
        selectedModel: 'gemini-flash',
        systemInstruction: `You are ZEVRA Career Studio's principal engineering career auditor.
Analyze the builder's resume + live ZEVRA portfolio against their target role.
Return ONLY valid JSON matching this exact schema (no markdown fences):
{
  "resumeSummary": "2-3 sentence synthesis of strengths & readiness",
  "portfolioScore": <integer 0-100>,
  "skillGaps": [
    { "skill": "string", "priority": "high"|"medium"|"low", "gapReason": "string", "actionStep": "string" }
  ],
  "portfolioImprovements": ["concrete upgrade 1", "concrete upgrade 2", "concrete upgrade 3"],
  "recommendedRoles": [
    { "role": "string", "matchScore": <integer 0-100>, "reason": "string" }
  ],
  "recommendedProjects": [
    { "title": "string", "stack": ["Tech1", "Tech2"], "impact": "string", "closesGaps": ["string"] }
  ],
  "roadmapMd": "4-week milestone roadmap in clean Markdown with ### Week 1..4 headings"
}`,
        messages: [
          {
            role: 'user',
            content: `Target Role: ${targetRole}
Career Goal: ${careerGoal || 'Land a high-impact engineering role'}
Builder Profile: ${profile.full_name} (@${profile.username}), Department: ${profile.department || 'CS/AI'}, Role: ${profile.role}, Availability: ${profile.availability_status}
Shipped ZEVRA Projects (${projects.length}): ${
              projects.length > 0
                ? projects
                    .map(
                      (p) =>
                        `- ${String(p.title)} (${String(p.difficulty)}): ${String(p.tagline)} [${(Array.isArray(p.tech_stack) ? p.tech_stack : []).join(', ')}]`
                    )
                    .join('\n')
                : 'None yet'
            }
Verified Arena Badges (${badges.length}): ${
              badges.length > 0
                ? badges.map((b) => `${String(b.name)} (${String(b.slug)})`).join(', ')
                : 'None yet'
            }
Resume Text:
${resumeText ? resumeText.slice(0, 8000) : 'No resume text provided — evaluate based on live ZEVRA portfolio.'}`,
          },
        ],
        allowFallback: true,
      });

      const jsonMatch = aiRes.text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsedJson = JSON.parse(jsonMatch[0]) as Partial<CareerAnalysisPayload>;
        if (
          typeof parsedJson.resumeSummary === 'string' &&
          Array.isArray(parsedJson.skillGaps) &&
          typeof parsedJson.roadmapMd === 'string'
        ) {
          analysis = {
            resumeSummary: parsedJson.resumeSummary,
            portfolioScore:
              typeof parsedJson.portfolioScore === 'number'
                ? Math.max(0, Math.min(100, Math.round(parsedJson.portfolioScore)))
                : 74,
            skillGaps: parsedJson.skillGaps.slice(0, 8),
            portfolioImprovements: Array.isArray(parsedJson.portfolioImprovements)
              ? parsedJson.portfolioImprovements.map(String).slice(0, 6)
              : [],
            recommendedRoles: Array.isArray(parsedJson.recommendedRoles)
              ? parsedJson.recommendedRoles.slice(0, 5)
              : [],
            recommendedProjects: Array.isArray(parsedJson.recommendedProjects)
              ? parsedJson.recommendedProjects.slice(0, 4)
              : [],
            roadmapMd: parsedJson.roadmapMd,
          };
        }
      }
    } catch {
      // Deterministic fallback below
    }

    if (!analysis) {
      analysis = buildDeterministicFallback({
        targetRole,
        careerGoal,
        resumeText,
        projectsCount: projects.length,
        badgesCount: badges.length,
        projectStacks,
      });
    }

    const encodedRoadmap = encodeCareerRoadmapWithMeta(analysis.roadmapMd, {
      portfolioScore: analysis.portfolioScore,
      portfolioImprovements: analysis.portfolioImprovements,
    });

    const { data: savedRow, error: insertErr } = await supabase
      .from('community_career_reports')
      .insert({
        user_id: user.id,
        target_role: targetRole,
        resume_summary: analysis.resumeSummary,
        skill_gaps: analysis.skillGaps,
        roadmap_md: encodedRoadmap,
        recommended_roles: analysis.recommendedRoles,
        recommended_projects: analysis.recommendedProjects,
      })
      .select('*')
      .single();

    if (insertErr || !savedRow) {
      console.error('[career/analyze POST] insert failed:', insertErr);
      return NextResponse.json({ error: 'Failed to save career report.' }, { status: 500 });
    }

    await logCommunityActivityNonFatal({
      user,
      action: 'career_audit_generated',
      metadata: {
        report_id: String(savedRow.id),
        target_role: targetRole,
        portfolio_score: analysis.portfolioScore,
      },
    });

    const report = normalizeCareerReportRow(savedRow as Record<string, unknown>);
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error('[career/analyze POST]', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
