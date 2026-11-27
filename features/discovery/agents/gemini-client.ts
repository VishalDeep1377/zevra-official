import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

export type GeminiTierRole = 'flash' | 'lite';

export interface GeminiStructuredResult<T> {
  ok: true;
  data: T;
  modelUsed: string;
}

export interface GeminiStructuredFailure {
  ok: false;
  reason: string;
}

function getModelOrder(role: GeminiTierRole): string[] {
  const flash = process.env.GEMINI_FLASH_MODEL || 'gemini-3.5-flash-lite';
  const lite = process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite';
  const fallback = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite';
  const secondFallback = process.env.GEMINI_SECOND_FALLBACK_MODEL || 'gemini-3.6-flash';

  const rawOrder =
    role === 'flash'
      ? [flash, lite, fallback, secondFallback]
      : [lite, fallback, secondFallback, flash];

  return Array.from(new Set(rawOrder));
}

function isRetryableQuotaOrServiceError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('rate')
  );
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

export async function generateStructuredJson<T>(params: {
  role: GeminiTierRole;
  systemInstruction: string;
  prompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
  signal?: AbortSignal;
}): Promise<GeminiStructuredResult<T> | GeminiStructuredFailure> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, reason: 'GEMINI_API_KEY not configured' };
  }

  if (params.signal?.aborted) {
    return { ok: false, reason: 'Request aborted by client' };
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = getModelOrder(params.role);
  const responseJsonSchema = z.toJSONSchema(params.schema) as Record<string, unknown>;

  let lastReason = 'Unknown Gemini failure';

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (params.signal?.aborted) {
        return { ok: false, reason: 'Request aborted by client' };
      }

      try {
        const response = await ai.models.generateContent({
          model,
          contents: params.prompt,
          config: {
            systemInstruction: params.systemInstruction,
            temperature: params.temperature ?? 0.2,
            responseMimeType: 'application/json',
            responseJsonSchema,
            abortSignal: params.signal,
          },
        });

        const text = response.text;
        if (!text) {
          lastReason = `${model} returned empty response`;
          break;
        }

        const parsedJson = JSON.parse(extractJsonText(text));
        const validated = params.schema.safeParse(parsedJson);
        if (!validated.success) {
          const issuesSummary = validated.error.issues
            .slice(0, 3)
            .map((iss) => `${iss.path.join('.') || 'root'}: ${iss.message}`)
            .join('; ');
          lastReason = `${model} schema mismatch (${issuesSummary})`;
          break;
        }

        return {
          ok: true,
          data: validated.data,
          modelUsed: model,
        };
      } catch (err) {
        if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
          return { ok: false, reason: 'Request aborted by client' };
        }

        lastReason = err instanceof Error ? err.message : String(err);

        if (attempt === 0 && isRetryableQuotaOrServiceError(err)) {
          const jitterMs = 400 + Math.floor(Math.random() * 500);
          await sleepWithAbort(jitterMs, params.signal);
          continue;
        }
        break;
      }
    }
  }

  return { ok: false, reason: lastReason };
}
