export type ResponseMode =
  | 'beginner'
  | 'professional'
  | 'academic'
  | 'developer'
  | 'creative';

export type ModelOptionId =
  | 'gemini-flash'
  | 'gemini-flash-lite'
  | 'groq-gpt-oss'
  | 'groq-qwen'
  | 'openrouter-free';

export type IntentCategory =
  | 'research'
  | 'coding'
  | 'writing'
  | 'learning'
  | 'analysis'
  | 'creation'
  | 'planning';

export interface IntelligenceCitation {
  id: string;
  sourceType: 'pdf' | 'web';
  label: string;
  pageNumber?: number;
  url?: string;
  snippet: string;
}

export interface ClaimVerificationItem {
  claim: string;
  status: 'supported' | 'needs_context' | 'unverified';
  evidence: string;
  sourceLabel: string | null;
}

export interface VerificationReport {
  checkedAt: string;
  summary: string;
  claims: ClaimVerificationItem[];
}

export interface ArtifactSlide {
  title: string;
  bullets: string[];
  speakerNotes?: string;
}

export interface IntelligenceArtifactPayload {
  slides?: ArtifactSlide[];
  sections?: Array<{ heading: string; body: string }>;
  language?: string;
  code?: string;
}

export interface IntelligenceArtifact {
  id: string;
  thread_id: string | null;
  artifact_type: 'document' | 'presentation' | 'code';
  title: string;
  payload: IntelligenceArtifactPayload;
  markdown_content: string;
  version: number;
  updated_at: string;
  created_at: string;
}

export interface IntelligenceAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  documentId?: string;
  previewDataUrl?: string;
}

export interface IntelligenceMessage {
  id: string;
  thread_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model_used: string | null;
  intent_tag: IntentCategory | null;
  citations: IntelligenceCitation[];
  verification_report: VerificationReport | null;
  artifact_id: string | null;
  artifact?: IntelligenceArtifact | null;
  attachments: IntelligenceAttachment[];
  latency_ms: number | null;
  created_at: string;
}

export interface IntelligenceThread {
  id: string;
  title: string;
  response_mode: ResponseMode;
  default_model: ModelOptionId;
  memory_enabled: boolean;
  web_search_enabled: boolean;
  last_intent: IntentCategory | null;
  is_pinned: boolean;
  updated_at: string;
  created_at: string;
}

export interface IntelligenceDocument {
  id: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  page_count: number;
  chunk_count: number;
  status: 'processing' | 'ready' | 'failed';
  extracted_preview: string | null;
  created_at: string;
}

export interface IntelligenceMemory {
  id: string;
  fact_text: string;
  category: string;
  is_enabled: boolean;
  created_at: string;
}

export interface IntelligencePromptHistoryItem {
  id: string;
  prompt_text: string;
  intent_tag: string | null;
  folder_tag: string;
  is_pinned: boolean;
  created_at: string;
}

export interface TaskPlanStep {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'done';
  outputSummary?: string;
}

export interface IntelligenceTaskPlan {
  id: string;
  thread_id: string | null;
  goal: string;
  steps: TaskPlanStep[];
  status: 'active' | 'completed';
  updated_at: string;
  created_at: string;
}

export interface IntelligenceItem {
  id: string;
  workspaceId: string;
  title: string;
  createdAt: string;
}
