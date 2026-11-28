import { GoogleGenAI } from '@google/genai';
import type { ModelOptionId } from '../types';

export interface ModelDescriptor {
  id: ModelOptionId;
  label: string;
  provider: 'gemini' | 'groq' | 'openrouter';
  supportsVision: boolean;
  freeTierNote: string;
}

export const MODEL_CATALOG: Record<ModelOptionId, ModelDescriptor> = {
  'gemini-flash': {
    id: 'gemini-flash',
    label: 'Gemini 3.8 Flash',
    provider: 'gemini',
    supportsVision: true,
    freeTierNote: 'Free Tier · Multimodal',
  },
  'gemini-flash-lite': {
    id: 'gemini-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    provider: 'gemini',
    supportsVision: true,
    freeTierNote: 'Free Tier · Ultra-Fast',
  },
  'groq-gpt-oss': {
    id: 'groq-gpt-oss',
    label: 'Groq · GPT-OSS 120B',
    provider: 'groq',
    supportsVision: false,
    freeTierNote: 'Free Tier · High Speed',
  },
  'groq-qwen': {
    id: 'groq-qwen',
    label: 'Groq · Qwen 3.8 27B',
    provider: 'groq',
    supportsVision: false,
    freeTierNote: 'Free Tier · Reasoning',
  },
  'openrouter-free': {
    id: 'openrouter-free',
    label: 'OpenRouter Free',
    provider: 'openrouter',
    supportsVision: false,
    freeTierNote: 'Free Router',
  },
};

export interface ChatTurnMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface InlineImageInput {
  mimeType: string;
  base64Data: string;
}

export interface ModelCallResult {
  text: string;
  modelUsed: string;
  providerUsed: string;
  latencyMs: number;
  degraded: boolean;
}

async function callGeminiModel(params: {
  modelName: string;
  systemInstruction: string;
  messages: ChatTurnMessage[];
  image?: InlineImageInput | null;
  signal?: AbortSignal;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY missing');
  }

  const ai = new GoogleGenAI({ apiKey });
  const historyText = params.messages
    .slice(0, -1)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');
  const latest = params.messages[params.messages.length - 1]?.content ?? '';
  const combinedPrompt = historyText ? `${historyText}\n\nUser: ${latest}` : latest;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: combinedPrompt },
  ];
  if (params.image) {
    parts.push({
      inlineData: {
        mimeType: params.image.mimeType,
        data: params.image.base64Data,
      },
    });
  }

  const res = await ai.models.generateContent({
    model: params.modelName,
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction: params.systemInstruction,
      temperature: 0.35,
      abortSignal: params.signal,
    },
  });

  const text = res.text?.trim();
  if (!text) throw new Error(`${params.modelName} returned empty text`);
  return text;
}

async function callOpenAiCompatible(params: {
  endpoint: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  messages: ChatTurnMessage[];
  extraHeaders?: Record<string, string>;
  signal?: AbortSignal;
}): Promise<string> {
  const res = await fetch(params.endpoint, {
    method: 'POST',
    signal: params.signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
      ...params.extraHeaders,
    },
    body: JSON.stringify({
      model: params.model,
      temperature: 0.35,
      messages: [
        { role: 'system', content: params.systemInstruction },
        ...params.messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${params.model} HTTP ${res.status}: ${body.slice(0, 120)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error(`${params.model} returned empty choices`);
  return content;
}

export async function generateWithFreeTierRouter(params: {
  selectedModel: ModelOptionId;
  systemInstruction: string;
  messages: ChatTurnMessage[];
  image?: InlineImageInput | null;
  signal?: AbortSignal;
  allowFallback?: boolean;
}): Promise<ModelCallResult> {
  const startedAt = Date.now();
  const hasImage = Boolean(params.image);
  const allowFallback = params.allowFallback ?? true;

  // Vision auto-routing: force vision-capable Gemini when image is attached
  const initialOption: ModelOptionId =
    hasImage && !MODEL_CATALOG[params.selectedModel].supportsVision
      ? 'gemini-flash'
      : params.selectedModel;

  const fallbackOrder: ModelOptionId[] = allowFallback
    ? Array.from(
        new Set<ModelOptionId>([
          initialOption,
          'gemini-flash',
          'gemini-flash-lite',
          ...(hasImage ? [] : (['groq-gpt-oss', 'groq-qwen', 'openrouter-free'] as ModelOptionId[])),
        ])
      )
    : [initialOption];

  let lastErr = '';

  for (let i = 0; i < fallbackOrder.length; i++) {
    if (params.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const option = fallbackOrder[i];
    try {
      let text = '';
      let modelLabel = MODEL_CATALOG[option].label;

      if (option === 'gemini-flash' || option === 'gemini-flash-lite') {
        const modelName =
          option === 'gemini-flash'
            ? process.env.GEMINI_FLASH_MODEL || 'gemini-3.8-flash'
            : process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite';
        text = await callGeminiModel({
          modelName,
          systemInstruction: params.systemInstruction,
          messages: params.messages,
          image: params.image,
          signal: params.signal,
        });
        modelLabel = modelName;
      } else if (option === 'groq-gpt-oss' || option === 'groq-qwen') {
        const groqKey = process.env.GROQ_API_KEY?.trim();
        if (!groqKey) throw new Error('GROQ_API_KEY not configured');
        const groqModel =
          option === 'groq-gpt-oss'
            ? process.env.GROQ_PRIMARY_MODEL || 'openai/gpt-oss-120b'
            : process.env.GROQ_SECONDARY_MODEL || 'qwen/qwen3.8-27b';
        text = await callOpenAiCompatible({
          endpoint: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: groqKey,
          model: groqModel,
          systemInstruction: params.systemInstruction,
          messages: params.messages,
          signal: params.signal,
        });
        modelLabel = groqModel;
      } else if (option === 'openrouter-free') {
        const orKey = process.env.OPENROUTER_API_KEY?.trim();
        if (!orKey) throw new Error('OPENROUTER_API_KEY not configured');
        const orModel = process.env.OPENROUTER_FREE_MODEL || 'openrouter/free';
        text = await callOpenAiCompatible({
          endpoint: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: orKey,
          model: orModel,
          systemInstruction: params.systemInstruction,
          messages: params.messages,
          extraHeaders: { 'X-Title': 'ZEVRA Intelligence' },
          signal: params.signal,
        });
        modelLabel = orModel;
      }

      return {
        text,
        modelUsed: modelLabel,
        providerUsed: MODEL_CATALOG[option].provider,
        latencyMs: Date.now() - startedAt,
        degraded: i > 0,
      };
    } catch (err) {
      if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
        throw new DOMException('Aborted', 'AbortError');
      }
      lastErr = err instanceof Error ? err.message : String(err);
    }
  }

  throw new Error(lastErr || 'All configured free-tier model providers failed.');
}
