import { NextResponse } from 'next/server';
import { z } from 'zod';
import { executeDiscoveryPipeline } from '@/features/discovery/agents/orchestrator';
import type { AgentEvent } from '@/features/discovery/agents/types';
import { getActiveWorkspaceId } from '@/features/discovery/services/catalog-repository';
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

const RunRequestSchema = z.object({
  query: z.string().trim().min(3, 'Enter at least 3 characters.').max(400, 'Prompt max 400 characters.'),
  filters: z
    .object({
      budgetPolicy: z
        .enum(['strict_free', 'open_source_only', 'freemium_ok', 'any'])
        .optional(),
      beginnerFriendlyOnly: z.boolean().optional(),
    })
    .optional(),
});

function formatSseEvent(event: AgentEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('discoveryAgents', user.id);
  if (!rl.success) {
    return NextResponse.json(
      {
        error: `Rate limit reached. Please wait ${rl.retryAfter}s before running another 7-agent search.`,
      },
      {
        status: 429,
        headers: buildRateLimitHeaders(rl),
      }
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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = RunRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Invalid discovery prompt.',
      },
      { status: 400 }
    );
  }

  const workspaceId = await getActiveWorkspaceId(user.id);
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = request.signal.aborted;

      const onAbort = () => {
        closed = true;
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      request.signal.addEventListener('abort', onAbort, { once: true });

      const safeEmit = (event: AgentEvent) => {
        if (closed || request.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(formatSseEvent(event)));
        } catch {
          closed = true;
        }
      };

      try {
        const report = await executeDiscoveryPipeline({
          query: parsed.data.query,
          filters: parsed.data.filters ?? {},
          userId: user.id,
          workspaceId,
          signal: request.signal,
          emit: safeEmit,
        });
        await consumeQuotaTokens(
          user,
          estimateTokensFromChars(parsed.data.query.length + JSON.stringify(report.recommendedOptions).length)
        );
      } catch (err) {
        if (!request.signal.aborted && !(err instanceof Error && err.name === 'AbortError')) {
          safeEmit({
            type: 'error',
            message: 'Unable to complete the 7-agent discovery run. Please try again.',
            code: 'PIPELINE_ERROR',
            retryable: true,
          });
        }
      } finally {
        request.signal.removeEventListener('abort', onAbort);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      ...buildRateLimitHeaders(rl),
    },
  });
}
