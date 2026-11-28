import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { queryRelevantChunks } from '@/features/intelligence/services/rag';
import { runTavilyWebSearch } from '@/features/intelligence/services/web-search';
import type { VerificationReport } from '@/features/intelligence/types';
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

const VerifyRequestSchema = z.object({
  messageId: z.string().optional(),
  content: z.string().trim().min(10).max(12000),
  selectedDocIds: z.array(z.string().uuid()).max(6).default([]),
  webSearchEnabled: z.boolean().default(false),
});

const VerificationOutputSchema = z.object({
  summary: z.string().min(6),
  claims: z
    .array(
      z.object({
        claim: z.string().min(5),
        status: z.enum(['supported', 'needs_context', 'unverified']),
        evidence: z.string().min(5),
        sourceLabel: z.string().nullable(),
      })
    )
    .min(1)
    .max(5),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('intelligenceVerify', user.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: `Verification limit reached. Wait ${rl.retryAfter}s.` },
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

  const parsed = VerifyRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid verification payload.' }, { status: 400 });
  }

  const [chunks, webResults] = await Promise.all([
    queryRelevantChunks({
      supabase,
      query: parsed.data.content.slice(0, 600),
      docIds: parsed.data.selectedDocIds,
      matchCount: 5,
    }),
    parsed.data.webSearchEnabled
      ? runTavilyWebSearch(parsed.data.content.slice(0, 160), request.signal)
      : Promise.resolve([]),
  ]);

  let report: VerificationReport = {
    checkedAt: new Date().toISOString(),
    summary:
      chunks.length > 0 || webResults.length > 0
        ? `Cross-checked against ${chunks.length} PDF chunk(s) and ${webResults.length} web source(s).`
        : 'No external PDF or Web sources enabled for cross-check; verify key claims manually.',
    claims: [
      {
        claim: parsed.data.content.split('\n')[0]?.slice(0, 140) || 'Primary response claim',
        status: chunks.length > 0 || webResults.length > 0 ? 'supported' : 'needs_context',
        evidence:
          chunks[0]?.content.slice(0, 180) ||
          webResults[0]?.content.slice(0, 180) ||
          'Attach a PDF or enable Web Research for source-backed claim verification.',
        sourceLabel: chunks[0]
          ? `${chunks[0].file_name} · p.${chunks[0].page_number}`
          : webResults[0]?.title ?? null,
      },
    ],
  };

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const model = process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite';
      const res = await ai.models.generateContent({
        model,
        contents: JSON.stringify({
          assistantAnswer: parsed.data.content.slice(0, 4000),
          pdfEvidence: chunks.map((c) => ({
            source: `${c.file_name} · p.${c.page_number}`,
            text: c.content,
          })),
          webEvidence: webResults.map((w) => ({
            source: `${w.title} (${w.url})`,
            text: w.content,
          })),
        }),
        config: {
          systemInstruction:
            'Extract up to 4 key factual claims from assistantAnswer and verify each strictly against pdfEvidence and webEvidence. Mark supported ONLY if backed by evidence; otherwise needs_context or unverified.',
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseJsonSchema: z.toJSONSchema(VerificationOutputSchema) as Record<
            string,
            unknown
          >,
        },
      });

      if (res.text) {
        const validated = VerificationOutputSchema.safeParse(JSON.parse(res.text));
        if (validated.success) {
          report = {
            checkedAt: new Date().toISOString(),
            ...validated.data,
          };
        }
      }
    } catch {
      // Keep deterministic verification fallback
    }
  }

  if (parsed.data.messageId && !parsed.data.messageId.startsWith('msg-')) {
    try {
      await supabase
        .from('intelligence_messages')
        .update({ verification_report: report })
        .eq('id', parsed.data.messageId)
        .eq('user_id', user.id);
    } catch {
      // Non-fatal
    }
  }

  const updatedQuota = await consumeQuotaTokens(
    user,
    estimateTokensFromChars(parsed.data.content.length + JSON.stringify(report).length)
  );

  return NextResponse.json({ report, quota: updatedQuota.quota });
}
