export type DiscoveryItemType = 'tool' | 'model';

export type PricingTier =
  | 'truly_free'
  | 'open_source'
  | 'freemium'
  | 'free_trial_only'
  | 'paid_only';

export type DataTrainingPolicy = 'no' | 'opt_out' | 'yes' | 'unknown';

export interface FreePlanLimits {
  summary: string;
  max_pdf_pages: number | null;
  max_file_mb: number | null;
  daily_or_monthly_credits: string;
  watermark: boolean;
  export_formats: string[];
  commercial_use: boolean | null;
  requires_credit_card: boolean;
}

export interface ItemCapabilities {
  tasks: string[];
  input_formats: string[];
  output_formats: string[];
  context_window_tokens: number | null;
  beginner_friendly: boolean;
  open_source: boolean;
  license: string | null;
}

export interface PrivacyProfile {
  trains_on_user_data: DataTrainingPolicy;
  retention_summary: string;
}

export interface DiscoveryCatalogItem {
  id: string;
  slug: string;
  name: string;
  vendor: string;
  item_type: DiscoveryItemType;
  category: string;
  tagline: string;
  official_url: string;
  pricing_url: string | null;
  privacy_url: string | null;
  pricing_tier: PricingTier;
  free_plan_limits: FreePlanLimits;
  capabilities: ItemCapabilities;
  paid_starts_at_usd: number | null;
  api_input_per_1m: number | null;
  api_output_per_1m: number | null;
  privacy_profile: PrivacyProfile;
  reliability_score: number;
  docs_quality_score: number;
  trending_score: number;
  release_date: string | null;
  last_verified_at: string;
}

export interface DiscoveryWorkflowStep {
  stepOrder: number;
  itemSlug: string;
  role: string;
  handoffNote: string;
}

export interface DiscoveryWorkflow {
  id: string;
  slug: string;
  title: string;
  task_slug: string;
  description: string;
  steps: DiscoveryWorkflowStep[];
}

export interface DiscoveryBookmark {
  id: string;
  user_id: string;
  item_slug: string;
  created_at: string;
}

export interface DiscoveryAgentRunSummary {
  id: string;
  query: string;
  cached: boolean;
  total_duration_ms: number | null;
  created_at: string;
}

export interface DiscoveryItem {
  id: string;
  workspaceId: string;
  title: string;
  createdAt: string;
}
