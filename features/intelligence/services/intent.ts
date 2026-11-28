import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type { IntentCategory } from '../types';

const IntentSchema = z.object({
  intent: z.enum([
    'research',
    'coding',
    'writing',
    'learning',
    'analysis',
    'creation',
    'planning',
  ]),
  suggestedAction: z.string().nullable(),
});

export interface IntentClassification {
  intent: IntentCategory;
  suggestedAction: string | null;
}

export function classifyIntentHeuristic(prompt: string): IntentClassification {
  const q = prompt.toLowerCase();
  if (
    q.includes('slide') ||
    q.includes('deck') ||
    q.includes('presentation') ||
    q.includes('document') ||
    q.includes('report')
  ) {
    return { intent: 'creation', suggestedAction: 'Export as Slides / Document' };
  }
  if (
    q.includes('code') ||
    q.includes('debug') ||
    q.includes('typescript') ||
    q.includes('react') ||
    q.includes('sql') ||
    q.includes('error') ||
    q.includes('function')
  ) {
    return { intent: 'coding', suggestedAction: 'Inspect Code & Run Preview' };
  }
  if (q.includes('plan') || q.includes('roadmap') || q.includes('steps') || q.includes('milestone')) {
    return { intent: 'planning', suggestedAction: 'Open in Task Planner' };
  }
  if (q.includes('pdf') || q.includes('research') || q.includes('compare') || q.includes('verify')) {
    return { intent: 'research', suggestedAction: 'Verify Claims' };
  }
  if (q.includes('learn') || q.includes('explain') || q.includes('teach') || q.includes('how does')) {
    return { intent: 'learning', suggestedAction: 'Switch to Beginner Mode' };
  }
  if (q.includes('write') || q.includes('draft') || q.includes('email') || q.includes('essay')) {
    return { intent: 'writing', suggestedAction: 'Export as DOCX / PDF' };
  }
  return { intent: 'analysis', suggestedAction: null };
}

export async function detectSmartIntent(
  prompt: string,
  signal?: AbortSignal
): Promise<IntentClassification> {
  const heuristic = classifyIntentHeuristic(prompt);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || prompt.trim().length < 18) {
    return heuristic;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite';
    const res = await ai.models.generateContent({
      model,
      contents: `Classify this user request: "${prompt.slice(0, 320)}"`,
      config: {
        systemInstruction:
          'Classify the user intent into one of: research, coding, writing, learning, analysis, creation, planning. Optionally suggest one short 2-4 word workflow action.',
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseJsonSchema: z.toJSONSchema(IntentSchema) as Record<string, unknown>,
        abortSignal: signal,
      },
    });
    if (res.text) {
      const parsed = IntentSchema.safeParse(JSON.parse(res.text));
      if (parsed.success) {
        return parsed.data;
      }
    }
  } catch {
    // Non-fatal fallback to fast heuristic
  }

  return heuristic;
}
