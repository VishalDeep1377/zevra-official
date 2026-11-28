import type { ResponseMode } from '../types';

export interface ResponseModeConfig {
  id: ResponseMode;
  label: string;
  shortDesc: string;
  systemPrompt: string;
}

export const RESPONSE_MODES: Record<ResponseMode, ResponseModeConfig> = {
  developer: {
    id: 'developer',
    label: 'Developer',
    shortDesc: 'Concise architecture, typed code, edge cases & trade-offs',
    systemPrompt:
      'Respond like a senior principal engineer. Prioritize exact technical accuracy, clean typed code blocks, security/edge-case notes, and concise bullets without fluff.',
  },
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    shortDesc: 'Clear analogies, step-by-step explanations, zero jargon',
    systemPrompt:
      'Explain clearly in plain English for a beginner. Avoid unexplained jargon, use concrete analogies, and break steps into small numbered actions.',
  },
  professional: {
    id: 'professional',
    label: 'Professional',
    shortDesc: 'Executive clarity, structured summaries & action items',
    systemPrompt:
      'Write in crisp executive/consulting style: lead with the bottom-line recommendation, use structured headings, and finish with clear next actions.',
  },
  academic: {
    id: 'academic',
    label: 'Academic',
    shortDesc: 'Rigorous reasoning, cited evidence & balanced caveats',
    systemPrompt:
      'Adopt an academic research tone. Cite provided PDF page numbers or web sources explicitly, distinguish supported facts from hypotheses, and note limitations.',
  },
  creative: {
    id: 'creative',
    label: 'Creative',
    shortDesc: 'Vivid storytelling, fresh angles & expressive structure',
    systemPrompt:
      'Think divergently with vivid framing, memorable hooks, and original structural ideas while staying grounded in any attached facts.',
  },
};
