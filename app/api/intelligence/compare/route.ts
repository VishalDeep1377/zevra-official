import { NextResponse } from 'next/server';
import { z } from 'zod';
import { RESPONSE_MODES } from '@/features/intelligence/services/modes';
import {
  generateWithFreeTierRouter,
  MODEL_CATALOG,
} from '@/features/intelligence/services/model-router';
import { queryRelevantChunks } from '@/features/intelligence/services/rag';
import type { ModelOptionId } from '@/features/intelligence/types';
import {
  assertQuotaAvailable,
  consumeQuotaTokens,
  estimateTokensFromChars,
  formatTimeUntilReset,
} from '@/lib/quota/user-token-quota';
import { buildRateLimitHeaders, checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const CompareRequestSchema = z.object({
  prompt: z.string().trim().min(3).max(4000),
  models: z
    .array(
      z.enum([
        'gemini-flash',
        'gemini-flash-lite',
        'groq-gpt-oss',
        'groq-qwen',
        'openrouter-free',
      ])
    )
    .min(2)
    .max(3),
  responseMode: z
    .enum(['beginner', 'professional', 'academic', 'developer', 'creative'])
    .default('developer'),
  selectedDocIds: z.array(z.string().uuid()).max(6).default([]),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('intelligenceCompare', user.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: `Compare limit reached. Wait ${rl.retryAfter}s.` },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const quotaCheck = await assertQuotaAvailable(user);
  if (!quotaCheck.allowed) {
    return NextResponse.json(
      {
        error: `Daily token limit (${quotaCheck.quota.tokenLimit.toLocaleString()}) reached. Resets in ${formatTimeUntilReset(quotaCheck.quota.resetsAt)}.`,
        quota: quotaCheck.quota,
      },
      { status: 429 }
    );
  }

  const parsed = CompareRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Select 2–3 models and enter a prompt.' }, { status: 400 });
  }

  const chunks = await queryRelevantChunks({
    supabase,
    query: parsed.data.prompt,
    docIds: parsed.data.selectedDocIds,
    matchCount: 4,
  });

  const modeCfg = RESPONSE_MODES[parsed.data.responseMode];
  const systemParts = [
    'You are ZEVRA Intelligence Model Arena.',
    `Response Mode (${modeCfg.label}): ${modeCfg.systemPrompt}`,
  ];
  if (chunks.length > 0) {
    systemParts.push(
      `PDF Context:\n${chunks.map((c) => `[${c.file_name} p.${c.page_number}]: ${c.content}`).join('\n')}`
    );
  }
  const systemInstruction = systemParts.join('\n\n');

  const settled = await Promise.allSettled(
    parsed.data.models.map(async (modelOption: ModelOptionId) => {
      const res = await generateWithFreeTierRouter({
        selectedModel: modelOption,
        systemInstruction,
        messages: [{ role: 'user', content: parsed.data.prompt }],
        signal: request.signal,
        allowFallback: false,
      });

      return {
        modelId: modelOption,
        label: MODEL_CATALOG[modelOption].label,
        modelUsed: res.modelUsed,
        status: 'ok' as const,
        text: res.text,
        latencyMs: res.latencyMs,
        estimatedTokens: Math.round(res.text.length / 4),
      };
    })
  );

  const results = settled.map((entry, idx) => {
    const modelOption = parsed.data.models[idx];
    if (entry.status === 'fulfilled') return entry.value;
    return {
      modelId: modelOption,
      label: MODEL_CATALOG[modelOption].label,
      modelUsed: modelOption,
      status: 'error' as const,
      text: entry.reason instanceof Error ? entry.reason.message : 'Provider unavailable',
      latencyMs: 0,
      estimatedTokens: 0,
    };
  });

  const totalChars =
    parsed.data.prompt.length * results.length +
    results.reduce((acc, r) => acc + (r.status === 'ok' ? r.text.length : 0), 0);
  const updatedQuota = await consumeQuotaTokens(user, estimateTokensFromChars(totalChars));

  return NextResponse.json(
    { results, quota: updatedQuota.quota },
    { headers: buildRateLimitHeaders(rl) }
  );
}
