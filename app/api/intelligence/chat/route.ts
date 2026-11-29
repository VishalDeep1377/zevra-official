import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { getPrivacySettings } from '@/features/settings/services/privacy';
import { detectSmartIntent } from '@/features/intelligence/services/intent';
import { RESPONSE_MODES } from '@/features/intelligence/services/modes';
import { generateWithFreeTierRouter } from '@/features/intelligence/services/model-router';
import { queryRelevantChunks } from '@/features/intelligence/services/rag';
import {
  ensureUserProfile,
  logIntelligenceActivityNonFatal,
  normalizeWorkspaceUuid,
} from '@/features/intelligence/services/repository';
import { runTavilyWebSearch } from '@/features/intelligence/services/web-search';
import type {
  IntelligenceArtifact,
  IntelligenceCitation,
  IntelligenceMemory,
  IntelligenceMessage,
  IntelligenceThread,
} from '@/features/intelligence/types';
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

const ChatRequestSchema = z.object({
  threadId: z.string().optional().nullable(),
  prompt: z.string().trim().min(1, 'Prompt cannot be empty.').max(6000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(12000),
      })
    )
    .max(16)
    .default([]),
  modelId: z
    .enum([
      'gemini-flash',
      'gemini-flash-lite',
      'groq-gpt-oss',
      'groq-qwen',
      'openrouter-free',
    ])
    .default('gemini-flash'),
  responseMode: z
    .enum(['beginner', 'professional', 'academic', 'developer', 'creative'])
    .default('developer'),
  memoryEnabled: z.boolean().default(true),
  webSearchEnabled: z.boolean().default(false),
  selectedDocIds: z.array(z.string().uuid()).max(6).default([]),
  generateArtifact: z.enum(['none', 'document', 'presentation']).default('none'),
  imageAttachment: z
    .object({
      name: z.string().max(160),
      mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
      base64Data: z.string().max(5_200_000), // ~3.5 MB binary
    })
    .optional()
    .nullable(),
  workspaceId: z.string().optional().nullable(),
});

const AutoMemorySchema = z.object({
  fact: z.string().min(6).max(200).nullable(),
});

async function maybeExtractAutoMemory(
  prompt: string,
  signal?: AbortSignal
): Promise<string | null> {
  const q = prompt.toLowerCase();
  if (
    prompt.length < 20 ||
    (!q.includes('i am') &&
      !q.includes("i'm") &&
      !q.includes('my ') &&
      !q.includes('prefer') &&
      !q.includes('always ') &&
      !q.includes('remember'))
  ) {
    return null;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite';
    const res = await ai.models.generateContent({
      model,
      contents: `User message: "${prompt.slice(0, 400)}"`,
      config: {
        systemInstruction:
          'If the user explicitly states a durable personal preference, role, tech stack, or ongoing project fact worth remembering across future chats, return {"fact": "..."}. Otherwise return {"fact": null}.',
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseJsonSchema: z.toJSONSchema(AutoMemorySchema) as Record<string, unknown>,
        abortSignal: signal,
      },
    });
    if (res.text) {
      const parsed = AutoMemorySchema.safeParse(JSON.parse(res.text));
      if (parsed.success && parsed.data.fact) {
        return parsed.data.fact;
      }
    }
  } catch {
    // Non-fatal
  }
  return null;
}

function formatSse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function tryExtractArtifact(
  text: string,
  kind: 'none' | 'document' | 'presentation',
  promptTitle: string
): { cleanText: string; artifactSpec: Omit<IntelligenceArtifact, 'id' | 'created_at' | 'updated_at'> | null } {
  if (kind === 'none') {
    return { cleanText: text, artifactSpec: null };
  }

  const jsonMatch = text.match(/```json\s*([\s\S]*?)```/i);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      if (kind === 'presentation' && Array.isArray(parsed.slides)) {
        return {
          cleanText: text.replace(jsonMatch[0], '').trim() || `Generated ${parsed.slides.length}-slide deck.`,
          artifactSpec: {
            thread_id: null,
            artifact_type: 'presentation',
            title: String(parsed.title || promptTitle).slice(0, 120),
            payload: { slides: parsed.slides },
            markdown_content: parsed.slides
              .map(
                (s: { title?: string; bullets?: string[] }, idx: number) =>
                  `## Slide ${idx + 1}: ${s.title ?? 'Slide'}\n${(s.bullets ?? []).map((b) => `- ${b}`).join('\n')}`
              )
              .join('\n\n'),
            version: 1,
          },
        };
      }
      if (kind === 'document' && Array.isArray(parsed.sections)) {
        return {
          cleanText: text.replace(jsonMatch[0], '').trim() || `Generated structured document.`,
          artifactSpec: {
            thread_id: null,
            artifact_type: 'document',
            title: String(parsed.title || promptTitle).slice(0, 120),
            payload: { sections: parsed.sections },
            markdown_content: parsed.sections
              .map(
                (s: { heading?: string; body?: string }) =>
                  `## ${s.heading ?? 'Section'}\n\n${s.body ?? ''}`
              )
              .join('\n\n'),
            version: 1,
          },
        };
      }
    } catch {
      // Fall back to markdown document artifact
    }
  }

  return {
    cleanText: text,
    artifactSpec: {
      thread_id: null,
      artifact_type: kind,
      title: promptTitle.slice(0, 120),
      payload:
        kind === 'presentation'
          ? {
              slides: text
                .split(/\n#{1,3}\s+/)
                .filter(Boolean)
                .slice(0, 10)
                .map((chunk, i) => {
                  const lines = chunk.split('\n').filter((l) => l.trim());
                  return {
                    title: lines[0]?.replace(/^#+\s*/, '') || `Slide ${i + 1}`,
                    bullets: lines
                      .slice(1, 5)
                      .map((l) => l.replace(/^[-*•\d.]+\s*/, '')),
                  };
                }),
            }
          : {
              sections: [{ heading: promptTitle.slice(0, 80), body: text }],
            },
      markdown_content: text,
      version: 1,
    },
  };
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

  const rl = await checkRateLimit('intelligenceChat', user.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: `Rate limit reached. Please wait ${rl.retryAfter}s.` },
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

  const rawBody = await request.json().catch(() => null);
  const parsed = ChatRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid chat request.' },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const safeWorkspaceId = normalizeWorkspaceUuid(input.workspaceId);
  await ensureUserProfile(user);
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

      const emit = (event: string, data: unknown) => {
        if (closed || request.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(formatSse(event, data)));
        } catch {
          closed = true;
        }
      };

      try {
        // 1. Smart Intent Detection + Privacy Settings (in parallel)
        const [intentResult, privacy] = await Promise.all([
          detectSmartIntent(input.prompt, request.signal),
          getPrivacySettings(supabase, user.id),
        ]);
        if (request.signal.aborted) return;
        emit('intent', intentResult);

        const effectiveMemoryEnabled = input.memoryEnabled && privacy.allow_ai_memory;

        // 2. Gather enabled Workspace Memory facts (non-fatal if not migrated)
        let memoryFacts: string[] = [];
        if (effectiveMemoryEnabled) {
          try {
            const { data: memRows } = await supabase
              .from('intelligence_memories')
              .select('fact_text')
              .eq('user_id', user.id)
              .eq('is_enabled', true)
              .order('created_at', { ascending: false })
              .limit(10);
            if (memRows) {
              memoryFacts = memRows.map((r) => String(r.fact_text));
            }
          } catch {
            // Non-fatal
          }
        }

        const citations: IntelligenceCitation[] = [];

        const [ragChunks, webResults] = await Promise.all([
          queryRelevantChunks({
            supabase,
            query: input.prompt,
            docIds: input.selectedDocIds,
            matchCount: 6,
          }),
          input.webSearchEnabled
            ? runTavilyWebSearch(input.prompt, request.signal)
            : Promise.resolve([]),
        ]);

        const seenPdfLabels = new Set<string>();
        for (const chunk of ragChunks) {
          const label = `${chunk.file_name} · p.${chunk.page_number}`;
          if (seenPdfLabels.has(label)) continue;
          seenPdfLabels.add(label);
          citations.push({
            id: `pdf-${chunk.id}`,
            sourceType: 'pdf',
            label,
            pageNumber: chunk.page_number,
            snippet: chunk.content.slice(0, 180),
          });
        }

        for (let i = 0; i < webResults.length; i++) {
          const w = webResults[i];
          citations.push({
            id: `web-${i}`,
            sourceType: 'web',
            label: `Web · ${w.title.slice(0, 34)}`,
            url: w.url,
            snippet: w.content.slice(0, 180),
          });
        }

        emit('context', {
          citations,
          memoryCount: memoryFacts.length,
          modelTarget: input.modelId,
        });

        // 3. Build system instruction with Response Mode + Memory + RAG + Web + Artifact instructions
        const modeCfg = RESPONSE_MODES[input.responseMode];
        const systemParts = [
          'You are ZEVRA Intelligence (Pillar 01 Command Center), an accurate, helpful AI engineering and research assistant.',
          `Response Mode (${modeCfg.label}): ${modeCfg.systemPrompt}`,
        ];

        if (memoryFacts.length > 0) {
          systemParts.push(
            `Enabled User Workspace Memory:\n${memoryFacts.map((f) => `- ${f}`).join('\n')}`
          );
        }

        if (ragChunks.length > 0) {
          systemParts.push(
            `Retrieved PDF Context (cite page numbers as [DocName · p.X]):\n${ragChunks
              .map((c) => `[${c.file_name} · p.${c.page_number}]: ${c.content}`)
              .join('\n\n')}`
          );
        }

        if (webResults.length > 0) {
          systemParts.push(
            `Web Research Snippets (cite sources clearly):\n${webResults
              .map((w) => `[${w.title}] (${w.url}): ${w.content}`)
              .join('\n\n')}`
          );
        }

        if (input.generateArtifact === 'presentation') {
          systemParts.push(
            'The user requested a Presentation Artifact. Provide a brief 2-sentence overview followed by a ```json block with schema: {"title":"...","slides":[{"title":"...","bullets":["..."],"speakerNotes":"..."}]}.'
          );
        } else if (input.generateArtifact === 'document') {
          systemParts.push(
            'The user requested a Document Artifact. Provide a brief 2-sentence overview followed by a ```json block with schema: {"title":"...","sections":[{"heading":"...","body":"..."}]}.'
          );
        }

        const result = await generateWithFreeTierRouter({
          selectedModel: input.modelId,
          systemInstruction: systemParts.join('\n\n'),
          messages: [...input.history, { role: 'user', content: input.prompt }],
          image: input.imageAttachment
            ? {
                mimeType: input.imageAttachment.mimeType,
                base64Data: input.imageAttachment.base64Data,
              }
            : null,
          signal: request.signal,
        });

        if (request.signal.aborted) return;

        const { cleanText, artifactSpec } = tryExtractArtifact(
          result.text,
          input.generateArtifact,
          input.prompt
        );

        // Stream in crisp chunks for smooth UI rendering
        const chunkSize = 48;
        for (let i = 0; i < cleanText.length; i += chunkSize) {
          if (request.signal.aborted) return;
          emit('message_chunk', { delta: cleanText.slice(i, i + chunkSize) });
        }

        // 4. Non-fatal DB persistence (skipped when save_chat_history=false)
        let threadId = privacy.save_chat_history
          ? input.threadId || `local-${Date.now()}`
          : `local-ephemeral-${randomUUID()}`;
        let savedThread: IntelligenceThread | null = null;
        let savedArtifact: IntelligenceArtifact | null = null;
        let savedMessageId = `msg-${Date.now()}`;

        if (privacy.save_chat_history) {
          try {
            if (!input.threadId || input.threadId.startsWith('local-')) {
            const { data: newThread } = await supabase
              .from('intelligence_threads')
              .insert({
                user_id: user.id,
                workspace_id: safeWorkspaceId,
                title: input.prompt.slice(0, 80),
                response_mode: input.responseMode,
                default_model: input.modelId,
                memory_enabled: input.memoryEnabled,
                web_search_enabled: input.webSearchEnabled,
                last_intent: intentResult.intent,
              })
              .select('*')
              .maybeSingle();
            if (newThread?.id) {
              threadId = String(newThread.id);
              savedThread = newThread as IntelligenceThread;
            }
          } else {
            const { data: updatedThread } = await supabase
              .from('intelligence_threads')
              .update({
                last_intent: intentResult.intent,
                response_mode: input.responseMode,
                default_model: input.modelId,
                updated_at: new Date().toISOString(),
              })
              .eq('id', threadId)
              .eq('user_id', user.id)
              .select('*')
              .maybeSingle();
            if (updatedThread) {
              savedThread = updatedThread as IntelligenceThread;
            }
          }

          if (!threadId.startsWith('local-')) {
            if (artifactSpec) {
              const { data: artRow } = await supabase
                .from('intelligence_artifacts')
                .insert({
                  user_id: user.id,
                  workspace_id: safeWorkspaceId,
                  thread_id: threadId,
                  artifact_type: artifactSpec.artifact_type,
                  title: artifactSpec.title,
                  payload: artifactSpec.payload,
                  markdown_content: artifactSpec.markdown_content,
                })
                .select('*')
                .maybeSingle();
              if (artRow) savedArtifact = artRow as IntelligenceArtifact;
            }

            await supabase.from('intelligence_messages').insert({
              thread_id: threadId,
              user_id: user.id,
              role: 'user',
              content: input.prompt,
              attachments: input.imageAttachment
                ? [
                    {
                      name: input.imageAttachment.name,
                      mimeType: input.imageAttachment.mimeType,
                      sizeBytes: Math.round((input.imageAttachment.base64Data.length * 3) / 4),
                    },
                  ]
                : [],
            });

            const { data: assistantRow } = await supabase
              .from('intelligence_messages')
              .insert({
                thread_id: threadId,
                user_id: user.id,
                role: 'assistant',
                content: cleanText,
                model_used: result.modelUsed,
                intent_tag: intentResult.intent,
                citations,
                artifact_id: savedArtifact?.id ?? null,
                latency_ms: result.latencyMs,
              })
              .select('id')
              .maybeSingle();
            if (assistantRow?.id) savedMessageId = String(assistantRow.id);

            await supabase.from('intelligence_prompt_history').insert({
              user_id: user.id,
              workspace_id: safeWorkspaceId,
              prompt_text: input.prompt.slice(0, 1000),
              intent_tag: intentResult.intent,
            });
          }
          } catch {
            // Non-fatal in local dev before migration 005
          }
        }

        if (!savedArtifact && artifactSpec) {
          savedArtifact = {
            id: `local-art-${Date.now()}`,
            ...artifactSpec,
            thread_id: threadId,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
        }

        await logIntelligenceActivityNonFatal({
          userId: user.id,
          workspaceId: safeWorkspaceId,
          action: 'intelligence_command_chat',
          metadata: {
            intent: intentResult.intent,
            modelUsed: result.modelUsed,
            responseMode: input.responseMode,
          },
        });

        const messagePayload: IntelligenceMessage = {
          id: savedMessageId,
          thread_id: threadId,
          role: 'assistant',
          content: cleanText,
          model_used: result.modelUsed,
          intent_tag: intentResult.intent,
          citations,
          verification_report: null,
          artifact_id: savedArtifact?.id ?? null,
          artifact: savedArtifact,
          attachments: [],
          latency_ms: result.latencyMs,
          created_at: new Date().toISOString(),
        };

        const consumedTokens = estimateTokensFromChars(
          input.prompt.length +
            cleanText.length +
            ragChunks.reduce((acc, c) => acc + c.content.length, 0) +
            (input.imageAttachment ? 1200 : 0)
        );
        const updatedQuota = await consumeQuotaTokens(user, consumedTokens);

        let memoryAdded: IntelligenceMemory | null = null;
        if (effectiveMemoryEnabled) {
          const autoFact = await maybeExtractAutoMemory(input.prompt, request.signal);
          if (autoFact) {
            try {
              const { data: memRow } = await supabase
                .from('intelligence_memories')
                .insert({
                  user_id: user.id,
                  workspace_id: safeWorkspaceId,
                  fact_text: autoFact,
                  category: 'auto_learned',
                  is_enabled: true,
                })
                .select('*')
                .maybeSingle();
              if (memRow) memoryAdded = memRow as IntelligenceMemory;
            } catch {
              // Non-fatal
            }
          }
        }

        if (privacy.save_chat_history && !savedThread) {
          const nowIso = new Date().toISOString();
          savedThread = {
            id: threadId,
            title: input.prompt.slice(0, 80),
            response_mode: input.responseMode,
            default_model: input.modelId,
            memory_enabled: effectiveMemoryEnabled,
            web_search_enabled: input.webSearchEnabled,
            last_intent: intentResult.intent,
            is_pinned: false,
            updated_at: nowIso,
            created_at: nowIso,
          };
        }

        emit('message_complete', {
          threadId,
          thread: savedThread,
          message: messagePayload,
          artifact: savedArtifact,
          suggestedAction: intentResult.suggestedAction,
          degraded: result.degraded,
          quota: updatedQuota.quota,
          memoryAdded,
        });
      } catch (err) {
        if (!request.signal.aborted && !(err instanceof Error && err.name === 'AbortError')) {
          emit('error', {
            message:
              err instanceof Error
                ? err.message
                : 'Unable to complete AI command. Please check your API keys or retry.',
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
