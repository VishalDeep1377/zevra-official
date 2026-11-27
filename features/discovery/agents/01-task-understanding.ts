import { z } from 'zod';
import { generateStructuredJson } from './gemini-client';
import type {
  BudgetPolicy,
  DiscoveryBlackboard,
  TaskUnderstandingOutput,
} from './types';

const TaskUnderstandingSchema = z.object({
  coreGoal: z.string().min(3),
  taskSlugs: z.array(z.string()).min(1).max(6),
  keywords: z.array(z.string()).min(1).max(10),
  inputConstraints: z.object({
    fileType: z.string().nullable(),
    minPages: z.number().int().nonnegative().nullable(),
    maxDurationMinutes: z.number().int().nonnegative().nullable(),
    platform: z.string().nullable(),
  }),
  outputFormat: z.string().nullable(),
  budgetPolicy: z.enum(['strict_free', 'open_source_only', 'freemium_ok', 'any']),
  excludeFreeTrials: z.boolean(),
  skillLevel: z.enum(['beginner', 'intermediate', 'advanced']),
});

function deterministicTaskParse(
  query: string,
  requestedBudget?: BudgetPolicy
): TaskUnderstandingOutput {
  const q = query.toLowerCase();
  const taskSlugs: string[] = [];
  const keywords = Array.from(
    new Set(
      q
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'with', 'from', 'need', 'tool', 'that', 'this'].includes(w))
    )
  ).slice(0, 8);

  if (q.includes('presentation') || q.includes('slide') || q.includes('deck') || q.includes('ppt')) {
    taskSlugs.push('presentation', 'slides');
  }
  if (q.includes('pdf') || q.includes('document') || q.includes('paper')) {
    taskSlugs.push('pdf_analysis', 'summarization');
  }
  if (q.includes('code') || q.includes('coding') || q.includes('ide') || q.includes('programming')) {
    taskSlugs.push('coding', 'local_llm');
  }
  if (q.includes('transcrib') || q.includes('audio') || q.includes('lecture') || q.includes('speech')) {
    taskSlugs.push('transcription', 'lecture_notes');
  }
  if (q.includes('research') || q.includes('academic') || q.includes('citation')) {
    taskSlugs.push('research');
  }
  if (q.includes('image') || q.includes('design') || q.includes('poster')) {
    taskSlugs.push('image_generation');
  }
  if (taskSlugs.length === 0) {
    taskSlugs.push('summarization', 'chat');
  }

  const pageMatch = q.match(/(\d+)\s*-?\s*page/);
  const minPages = pageMatch ? Number.parseInt(pageMatch[1], 10) : null;

  const hourMatch = q.match(/(\d+)\s*-?\s*hour/);
  const minMatch = q.match(/(\d+)\s*-?\s*min/);
  const maxDurationMinutes = hourMatch
    ? Number.parseInt(hourMatch[1], 10) * 60
    : minMatch
      ? Number.parseInt(minMatch[1], 10)
      : null;

  const fileType = q.includes('pdf')
    ? 'pdf'
    : q.includes('lecture') || q.includes('audio') || q.includes('mp3')
      ? 'audio'
      : q.includes('code')
        ? 'code'
        : null;

  const outputFormat =
    q.includes('presentation') || q.includes('slide') || q.includes('deck')
      ? 'slides'
      : q.includes('transcrib')
        ? 'text'
        : q.includes('code')
          ? 'code'
          : null;

  const platform = q.includes('windows')
    ? 'windows'
    : q.includes('mac')
      ? 'macos'
      : q.includes('linux')
        ? 'linux'
        : null;

  let budgetPolicy: BudgetPolicy = requestedBudget ?? 'strict_free';
  if (!requestedBudget) {
    if (q.includes('open-source') || q.includes('open source') || q.includes('local')) {
      budgetPolicy = 'open_source_only';
    } else if (q.includes('free')) {
      budgetPolicy = 'strict_free';
    }
  }

  return {
    coreGoal: query.trim(),
    taskSlugs: Array.from(new Set(taskSlugs)),
    keywords: keywords.length > 0 ? keywords : ['ai', 'free'],
    inputConstraints: {
      fileType,
      minPages,
      maxDurationMinutes,
      platform,
    },
    outputFormat,
    budgetPolicy,
    excludeFreeTrials: budgetPolicy !== 'any',
    skillLevel: q.includes('local') || q.includes('open-source') ? 'intermediate' : 'beginner',
  };
}

export async function runTaskUnderstandingAgent(
  blackboard: DiscoveryBlackboard,
  signal?: AbortSignal
): Promise<{ modelUsed: string; summary: string }> {
  const budgetHint = blackboard.filters.budgetPolicy
    ? `User UI filter budgetPolicy: ${blackboard.filters.budgetPolicy}.`
    : 'Default budgetPolicy to strict_free if user mentions free.';

  const res = await generateStructuredJson({
    role: 'lite',
    signal,
    temperature: 0.1,
    schema: TaskUnderstandingSchema,
    systemInstruction:
      'You are Agent 01 (Task Understanding) for ZEVRA Discovery. Extract structured intent, numeric constraints (like 100-page PDF or 2-hour lecture), output format, and strict free-tier policy from the user prompt. Allowed taskSlugs include: presentation, slides, presentation_outline, pdf_analysis, summarization, research, coding, code_completion, local_llm, transcription, lecture_notes, image_generation, chat.',
    prompt: `User request: "${blackboard.query}"\n${budgetHint}\nBeginner-only filter: ${Boolean(blackboard.filters.beginnerFriendlyOnly)}.`,
  });

  if (res.ok) {
    const parsed = res.data;
    if (blackboard.filters.budgetPolicy) {
      parsed.budgetPolicy = blackboard.filters.budgetPolicy;
      parsed.excludeFreeTrials = blackboard.filters.budgetPolicy !== 'any';
    }
    blackboard.taskUnderstanding = parsed;
    return {
      modelUsed: res.modelUsed,
      summary: `Goal: "${parsed.coreGoal}" · Tasks: ${parsed.taskSlugs.join(', ')} · Policy: ${parsed.budgetPolicy}`,
    };
  }

  blackboard.degraded = true;
  const fallback = deterministicTaskParse(blackboard.query, blackboard.filters.budgetPolicy);
  blackboard.taskUnderstanding = fallback;
  return {
    modelUsed: 'deterministic-parser',
    summary: `Parsed offline (${res.reason.slice(0, 60)}): ${fallback.taskSlugs.join(', ')}`,
  };
}
