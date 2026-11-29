import { NextResponse } from 'next/server';
import { MatchmakerRequestSchema } from '@/features/community/schemas';
import { loadCommunityBootstrap } from '@/features/community/services/community-repository';
import type { MatchmakerMatch } from '@/features/community/types';
import { generateWithFreeTierRouter } from '@/features/intelligence/services/model-router';
import { getBuilderProfile } from '@/features/profile/services/profile-repository';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

function tokenizeSkills(inputs: Array<string | null | undefined>): string[] {
  const set = new Set<string>();
  for (const raw of inputs) {
    if (!raw) continue;
    for (const part of raw.split(/[,/|·\s]+/)) {
      const clean = part.trim().toLowerCase();
      if (clean.length >= 2) {
        set.add(clean);
      }
    }
  }
  return Array.from(set);
}

function scoreCandidateDeterministic(params: {
  userTokens: Set<string>;
  focusTokens: string[];
  requiredSkills: string[];
  searchableText: string;
}): {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  reason: string;
} {
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const skill of params.requiredSkills) {
    const norm = skill.toLowerCase().trim();
    if (
      params.userTokens.has(norm) ||
      Array.from(params.userTokens).some((u) => u.includes(norm) || norm.includes(u))
    ) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const lowerText = params.searchableText.toLowerCase();
  const focusHits = params.focusTokens.filter((t) => lowerText.includes(t)).length;

  const skillRatio =
    params.requiredSkills.length > 0
      ? matchedSkills.length / params.requiredSkills.length
      : 0.5;
  const focusBonus =
    params.focusTokens.length > 0 ? (focusHits / params.focusTokens.length) * 28 : 12;

  const rawScore = Math.round(35 + skillRatio * 45 + focusBonus);
  const score = Math.max(25, Math.min(98, rawScore));

  const reason =
    matchedSkills.length > 0
      ? `Strong alignment on ${matchedSkills.slice(0, 3).join(', ')} with room to grow into ${missingSkills.slice(0, 2).join(', ') || 'new architecture patterns'}.`
      : `Matches your focus area and offers a chance to collaborate on ${params.requiredSkills.slice(0, 3).join(', ') || 'full-stack delivery'}.`;

  return { score, matchedSkills, missingSkills, reason };
}

function extractJsonArray(rawText: string): unknown[] | null {
  const cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('dashboardApi', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = MatchmakerRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed.',
        details: parsed.error.issues.map((i) => i.message),
      },
      { status: 400 }
    );
  }

  const { mode, focusQuery } = parsed.data;
  const [profile, bootstrap] = await Promise.all([
    getBuilderProfile(user),
    loadCommunityBootstrap(user.id),
  ]);

  const userProjects = bootstrap.projects.filter((p) => p.author_id === user.id);
  const userPosts = bootstrap.posts.filter((p) => p.author_id === user.id);

  const userSkills = Array.from(
    new Set([
      ...userProjects.flatMap((p) => p.tech_stack),
      ...userPosts.flatMap((p) => p.tags),
    ])
  );
  const focusTokens = tokenizeSkills([focusQuery]);
  const userTokens = new Set([
    ...userSkills.map((s) => s.toLowerCase()),
    ...tokenizeSkills([profile.department, focusQuery]),
  ]);

  interface CandidateItem {
    id: string;
    kind: 'collab_listing' | 'project';
    title: string;
    summary: string;
    skills: string[];
    rolesNeeded?: string[];
    spotsRemaining?: number;
    difficulty?: 'beginner' | 'intermediate' | 'advanced';
    repoUrl?: string;
    author: MatchmakerMatch['author'];
  }

  let candidates: CandidateItem[] = [];

  if (mode === 'find_team') {
    const openListings = bootstrap.collabListings.filter(
      (l) => l.status === 'open' && l.creator_id !== user.id
    );
    const pool =
      openListings.length > 0
        ? openListings
        : bootstrap.collabListings.filter((l) => l.status === 'open');

    candidates = pool.slice(0, 12).map((l) => ({
      id: l.id,
      kind: 'collab_listing',
      title: l.title,
      summary: l.summary,
      skills: l.required_skills,
      rolesNeeded: l.roles_needed,
      spotsRemaining: Math.max(0, l.spots_total - l.spots_filled),
      author: l.creator,
    }));
  } else {
    const projectPool = bootstrap.projects.filter((p) => p.author_id !== user.id);
    const pool = projectPool.length > 0 ? projectPool : bootstrap.projects;

    candidates = pool.slice(0, 12).map((p) => ({
      id: p.id,
      kind: 'project',
      title: p.title,
      summary: `${p.tagline}. ${p.description.slice(0, 220)}`,
      skills: p.tech_stack,
      difficulty: p.difficulty,
      repoUrl: p.repo_url,
      author: p.author,
    }));
  }

  if (candidates.length === 0) {
    return NextResponse.json({
      matches: [],
      engine: 'deterministic-fallback',
      userSkills,
    });
  }

  const deterministicMatches: MatchmakerMatch[] = candidates
    .map((c) => {
      const scored = scoreCandidateDeterministic({
        userTokens,
        focusTokens,
        requiredSkills: c.skills,
        searchableText: `${c.title} ${c.summary} ${c.skills.join(' ')} ${(c.rolesNeeded ?? []).join(' ')}`,
      });
      return {
        id: c.id,
        kind: c.kind,
        title: c.title,
        summary: c.summary,
        score: scored.score,
        matchedSkills: scored.matchedSkills,
        missingSkills: scored.missingSkills,
        reason: scored.reason,
        rolesNeeded: c.rolesNeeded,
        spotsRemaining: c.spotsRemaining,
        difficulty: c.difficulty,
        repoUrl: c.repoUrl,
        author: c.author,
      };
    })
    .sort((a, b) => b.score - a.score);

  // Attempt Gemini Flash matchmaking, falling back deterministically if unavailable
  let engine: 'gemini-flash' | 'deterministic-fallback' = 'deterministic-fallback';
  let finalMatches = deterministicMatches.slice(0, 5);

  try {
    const builderSummary = {
      name: profile.full_name,
      department: profile.department,
      availability: profile.availability_status,
      inferredSkills: userSkills,
      shippedProjects: userProjects.map((p) => ({
        title: p.title,
        techStack: p.tech_stack,
      })),
      focusQuery: focusQuery || null,
    };

    const candidateSummary = candidates.map((c) => ({
      id: c.id,
      title: c.title,
      summary: c.summary.slice(0, 240),
      skills: c.skills,
      rolesNeeded: c.rolesNeeded ?? [],
      difficulty: c.difficulty ?? null,
    }));

    const aiRes = await generateWithFreeTierRouter({
      selectedModel: 'gemini-flash',
      allowFallback: false,
      systemInstruction:
        'You are ZEVRA AI Matchmaker. Rank the top candidate matches for a student builder. Return ONLY a raw JSON array (no markdown fences) of objects with keys: id (string), score (integer 0-100), matchedSkills (string[]), missingSkills (string[]), reason (1 concise sentence under 140 chars).',
      messages: [
        {
          role: 'user',
          content: `Mode: ${mode}\nBuilder Profile:\n${JSON.stringify(builderSummary)}\n\nCandidates:\n${JSON.stringify(candidateSummary)}`,
        },
      ],
    });

    const parsedArray = extractJsonArray(aiRes.text);
    if (parsedArray && parsedArray.length > 0) {
      const candidateById = new Map(candidates.map((c) => [c.id, c]));
      const aiMatches: MatchmakerMatch[] = [];

      for (const item of parsedArray) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const id = String(rec.id ?? '');
        const cand = candidateById.get(id);
        if (!cand) continue;

        const score = Math.max(
          0,
          Math.min(100, Math.round(Number(rec.score ?? 70)) || 70)
        );
        const matchedSkills = Array.isArray(rec.matchedSkills)
          ? rec.matchedSkills.map(String).slice(0, 6)
          : [];
        const missingSkills = Array.isArray(rec.missingSkills)
          ? rec.missingSkills.map(String).slice(0, 6)
          : [];
        const reason = String(rec.reason ?? '').trim() || 'Strong technical alignment.';

        aiMatches.push({
          id: cand.id,
          kind: cand.kind,
          title: cand.title,
          summary: cand.summary,
          score,
          matchedSkills,
          missingSkills,
          reason,
          rolesNeeded: cand.rolesNeeded,
          spotsRemaining: cand.spotsRemaining,
          difficulty: cand.difficulty,
          repoUrl: cand.repoUrl,
          author: cand.author,
        });
      }

      if (aiMatches.length > 0) {
        finalMatches = aiMatches.sort((a, b) => b.score - a.score).slice(0, 5);
        engine = 'gemini-flash';
      }
    }
  } catch {
    // Deterministic fallback already populated
  }

  return NextResponse.json({
    matches: finalMatches,
    engine,
    userSkills,
  });
}
