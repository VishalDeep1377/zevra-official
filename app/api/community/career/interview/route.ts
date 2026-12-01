import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { buildRateLimitHeaders, checkRateLimit } from '@/lib/ratelimit';
import { ensureUserProfile } from '@/features/intelligence/services/repository';
import { generateWithFreeTierRouter } from '@/features/intelligence/services/model-router';
import { CareerInterviewSchema } from '@/features/community/schemas';
import { logCommunityActivityNonFatal } from '@/features/community/services/community-repository';
import type {
  CodingDrillDifficulty,
  CodingDrillEvaluation,
  CodingDrillProblem,
  InterviewRoundType,
  MockInterviewEvaluation,
  MockInterviewQuestion,
} from '@/features/community/types';

function fallbackInterviewQuestions(
  targetRole: string,
  roundType: InterviewRoundType
): MockInterviewQuestion[] {
  if (roundType === 'system_design') {
    return [
      {
        id: 'sd-1',
        question: `Design a rate-limited, multi-tenant AI API gateway for a ${targetRole} platform handling 50k RPS.`,
        focusArea: 'Distributed Rate Limiting & Fault Isolation',
        hints: ['Token bucket in Redis', 'Circuit breakers & fallback routing', 'Idempotency keys'],
      },
      {
        id: 'sd-2',
        question: 'How would you design real-time notifications and presence across web and mobile clients with minimal fan-out latency?',
        focusArea: 'Pub/Sub & Fan-out Architecture',
        hints: ['WebSockets / SSE', 'Message broker partitioning', 'Backpressure handling'],
      },
      {
        id: 'sd-3',
        question: 'Describe how you would index and query 10M vector embeddings with strict per-tenant row-level isolation.',
        focusArea: 'RAG Retrieval & Multi-Tenant Security',
        hints: ['HNSW vs IVFFlat', 'Metadata pre-filtering', 'RLS enforcement'],
      },
    ];
  }

  if (roundType === 'behavioral') {
    return [
      {
        id: 'bh-1',
        question: 'Tell me about a time you inherited ambiguous requirements or a broken system and shipped a reliable fix under time pressure.',
        focusArea: 'Ownership & Ambiguity Resolution (STAR)',
        hints: ['Situation & constraints', 'Tradeoffs you chose', 'Quantifiable outcome'],
      },
      {
        id: 'bh-2',
        question: 'Describe a technical disagreement with a teammate or mentor. How did you resolve it?',
        focusArea: 'Collaboration & Engineering Judgment',
        hints: ['Evidence-driven comparison', 'Prototype or benchmark', 'Alignment after decision'],
      },
      {
        id: 'bh-3',
        question: 'What is the hardest bug or production incident you debugged, and what guardrails did you add afterward?',
        focusArea: 'Postmortem & Prevention Mindset',
        hints: ['Root cause isolation', 'Monitoring & alerts', 'Automated regression test'],
      },
    ];
  }

  return [
    {
      id: 'tech-1',
      question: `For a ${targetRole} role, how do you prevent race conditions and stale closures in concurrent async data flows?`,
      focusArea: 'Concurrency & Async Correctness',
      hints: ['AbortController / request sequencing', 'Optimistic locking', 'Idempotent mutations'],
    },
    {
      id: 'tech-2',
      question: 'Explain how you profile and eliminate N+1 database queries and excessive client re-renders in a full-stack app.',
      focusArea: 'Database & Runtime Performance',
      hints: ['Batching / joins', 'Indexing & EXPLAIN ANALYZE', 'Memoization & streaming'],
    },
    {
      id: 'tech-3',
      question: 'How do you design strict input validation, auth boundaries, and secret hygiene across API routes?',
      focusArea: 'Application Security',
      hints: ['Zod schema validation', 'Least-privilege RLS', 'Server-only secrets'],
    },
  ];
}

function fallbackCodingProblem(
  topic: string,
  difficulty: CodingDrillDifficulty
): CodingDrillProblem {
  return {
    title: `Sliding Window Rate Limiter (${topic})`,
    difficulty,
    topic,
    promptMd: `Implement a function \`canAcceptRequests(timestamps: number[], windowMs: number, limit: number): boolean[]\` that processes sorted event timestamps (in ms) and returns for each request whether it is allowed under a sliding window of \`windowMs\` milliseconds with at most \`limit\` accepted requests.`,
    constraints: [
      '1 <= timestamps.length <= 10^5',
      '1 <= windowMs <= 10^7',
      '1 <= limit <= 10^4',
      'Target O(N) time and O(limit) space.',
    ],
    examples: [
      {
        input: 'timestamps = [100, 200, 300, 1150], windowMs = 1000, limit = 2',
        output: '[true, true, false, true]',
        explanation: 'At 300ms, 100 and 200 are still within [300-1000, 300], so 300 is rejected.',
      },
    ],
    starterCode: `export function canAcceptRequests(
  timestamps: number[],
  windowMs: number,
  limit: number
): boolean[] {
  // Maintain a queue of accepted timestamps within the active window
  const result: boolean[] = [];
  return result;
}`,
  };
}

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
    const parsed = CareerInterviewSchema.safeParse(rawBody);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
      return NextResponse.json({ error: 'Validation failed.', details }, { status: 422 });
    }

    const body = parsed.data;

    // ── Mode 1A: Mock Interview Generate ───────────────────────────────────────
    if (body.mode === 'mock_interview' && body.action === 'generate') {
      let questions: MockInterviewQuestion[] | null = null;
      try {
        const aiRes = await generateWithFreeTierRouter({
          selectedModel: 'gemini-flash',
          systemInstruction: `Generate 3 tailored ${body.roundType} mock interview questions for a ${body.targetRole} candidate.
Return ONLY JSON array:
[{ "id": "q1", "question": "string", "focusArea": "string", "hints": ["hint1", "hint2"] }]`,
          messages: [
            {
              role: 'user',
              content: `Role: ${body.targetRole}\nRound: ${body.roundType}`,
            },
          ],
          allowFallback: true,
        });
        const match = aiRes.text.match(/\[[\s\S]*\]/);
        if (match) {
          const arr = JSON.parse(match[0]) as MockInterviewQuestion[];
          if (Array.isArray(arr) && arr.length > 0 && arr[0]?.question) {
            questions = arr.slice(0, 5);
          }
        }
      } catch {
        // fallback below
      }

      return NextResponse.json(
        { questions: questions ?? fallbackInterviewQuestions(body.targetRole, body.roundType) },
        { status: 200 }
      );
    }

    // ── Mode 1B: Mock Interview Evaluate ───────────────────────────────────────
    if (body.mode === 'mock_interview' && body.action === 'evaluate') {
      let evaluation: MockInterviewEvaluation | null = null;
      try {
        const aiRes = await generateWithFreeTierRouter({
          selectedModel: 'gemini-flash',
          systemInstruction: `You are a bar-raiser interviewer for ${body.targetRole} (${body.roundType} round).
Evaluate the candidate's answer strictly and constructively.
Return ONLY valid JSON:
{
  "score": <integer 0-100>,
  "strengths": ["strength 1", "strength 2"],
  "gaps": ["gap 1", "gap 2"],
  "idealSampleAnswer": "concise high-signal model answer"
}`,
          messages: [
            {
              role: 'user',
              content: `Question: ${body.question}\n\nCandidate Answer:\n${body.answer}`,
            },
          ],
          allowFallback: true,
        });

        const match = aiRes.text.match(/\{[\s\S]*\}/);
        if (match) {
          const obj = JSON.parse(match[0]) as Partial<MockInterviewEvaluation>;
          if (typeof obj.score === 'number' && typeof obj.idealSampleAnswer === 'string') {
            evaluation = {
              score: Math.max(0, Math.min(100, Math.round(obj.score))),
              strengths: Array.isArray(obj.strengths) ? obj.strengths.map(String) : [],
              gaps: Array.isArray(obj.gaps) ? obj.gaps.map(String) : [],
              idealSampleAnswer: obj.idealSampleAnswer,
            };
          }
        }
      } catch {
        // fallback below
      }

      if (!evaluation) {
        const wordCount = body.answer.trim().split(/\s+/).length;
        const score = Math.min(88, 52 + Math.min(36, Math.floor(wordCount / 3)));
        evaluation = {
          score,
          strengths: [
            'Addressed the core prompt directly.',
            wordCount > 45 ? 'Provided concrete implementation detail.' : 'Concise framing.',
          ],
          gaps: [
            'Quantify tradeoffs (latency, memory, failure modes) more explicitly.',
            'Include an edge-case or observability check to round out the answer.',
          ],
          idealSampleAnswer:
            'Structure your response with context, core architecture/mechanism, explicit tradeoffs (complexity, failure handling), and measurable verification.',
        };
      }

      await logCommunityActivityNonFatal({
        user,
        action: 'mock_interview_completed',
        metadata: {
          target_role: body.targetRole,
          round_type: body.roundType,
          score: evaluation.score,
        },
      });

      return NextResponse.json({ evaluation }, { status: 200 });
    }

    // ── Mode 2A: Coding Drill Generate ─────────────────────────────────────────
    if (body.mode === 'coding_drill' && body.action === 'generate') {
      let problem: CodingDrillProblem | null = null;
      try {
        const aiRes = await generateWithFreeTierRouter({
          selectedModel: 'gemini-flash',
          systemInstruction: `Generate one practical ${body.difficulty} coding drill on "${body.topic}" calibrated for ${body.targetRole}.
Return ONLY valid JSON:
{
  "title": "string",
  "difficulty": "${body.difficulty}",
  "topic": "${body.topic}",
  "promptMd": "clear problem statement",
  "constraints": ["constraint 1", "constraint 2"],
  "examples": [{ "input": "string", "output": "string", "explanation": "string" }],
  "starterCode": "TypeScript function signature"
}`,
          messages: [
            {
              role: 'user',
              content: `Topic: ${body.topic}, Difficulty: ${body.difficulty}, Role: ${body.targetRole}`,
            },
          ],
          allowFallback: true,
        });
        const match = aiRes.text.match(/\{[\s\S]*\}/);
        if (match) {
          const obj = JSON.parse(match[0]) as Partial<CodingDrillProblem>;
          if (typeof obj.title === 'string' && typeof obj.promptMd === 'string') {
            problem = {
              title: obj.title,
              difficulty: body.difficulty,
              topic: body.topic,
              promptMd: obj.promptMd,
              constraints: Array.isArray(obj.constraints) ? obj.constraints.map(String) : [],
              examples: Array.isArray(obj.examples) ? obj.examples : [],
              starterCode: typeof obj.starterCode === 'string' ? obj.starterCode : 'export function solve() {}',
            };
          }
        }
      } catch {
        // fallback below
      }

      return NextResponse.json(
        { problem: problem ?? fallbackCodingProblem(body.topic, body.difficulty) },
        { status: 200 }
      );
    }

    // ── Mode 2B: Coding Drill Evaluate ─────────────────────────────────────────
    if (body.mode === 'coding_drill' && body.action === 'evaluate') {
      let evaluation: CodingDrillEvaluation | null = null;
      try {
        const aiRes = await generateWithFreeTierRouter({
          selectedModel: 'gemini-flash',
          systemInstruction: `You are an automated coding judge. Review the candidate's ${body.language} code for correctness, edge cases, and time/space complexity.
Return ONLY valid JSON:
{
  "passed": <boolean>,
  "score": <integer 0-100>,
  "timeComplexity": "e.g. O(N)",
  "spaceComplexity": "e.g. O(N)",
  "edgeCasesMissed": ["edge case 1"],
  "feedbackMd": "concise technical review"
}`,
          messages: [
            {
              role: 'user',
              content: `Problem: ${body.problemTitle}\n${body.problemPrompt}\n\nSubmitted (${body.language}):\n${body.code}`,
            },
          ],
          allowFallback: true,
        });
        const match = aiRes.text.match(/\{[\s\S]*\}/);
        if (match) {
          const obj = JSON.parse(match[0]) as Partial<CodingDrillEvaluation>;
          if (typeof obj.score === 'number' && typeof obj.feedbackMd === 'string') {
            evaluation = {
              passed: Boolean(obj.passed),
              score: Math.max(0, Math.min(100, Math.round(obj.score))),
              timeComplexity: String(obj.timeComplexity ?? 'O(N)'),
              spaceComplexity: String(obj.spaceComplexity ?? 'O(N)'),
              edgeCasesMissed: Array.isArray(obj.edgeCasesMissed)
                ? obj.edgeCasesMissed.map(String)
                : [],
              feedbackMd: obj.feedbackMd,
            };
          }
        }
      } catch {
        // fallback below
      }

      if (!evaluation) {
        const hasLoop = /\b(for|while|map|reduce|forEach)\b/.test(body.code);
        const hasReturn = /\breturn\b/.test(body.code);
        const score = hasLoop && hasReturn ? 78 : 55;
        evaluation = {
          passed: score >= 70,
          score,
          timeComplexity: hasLoop ? 'O(N)' : 'O(1)',
          spaceComplexity: 'O(N)',
          edgeCasesMissed: [
            'Verify empty input array and boundary conditions (limit = 1 or windowMs = 0).',
          ],
          feedbackMd:
            score >= 70
              ? 'Clean iterative structure and explicit return path. Double-check boundary inputs and integer overflow/strict inequality.'
              : 'Your solution appears incomplete — ensure you iterate over inputs and return the computed output.',
        };
      }

      await logCommunityActivityNonFatal({
        user,
        action: 'coding_drill_evaluated',
        metadata: {
          problem_title: body.problemTitle,
          passed: evaluation.passed,
          score: evaluation.score,
        },
      });

      return NextResponse.json({ evaluation }, { status: 200 });
    }

    return NextResponse.json({ error: 'Unsupported interview mode.' }, { status: 400 });
  } catch (err) {
    console.error('[career/interview POST]', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
