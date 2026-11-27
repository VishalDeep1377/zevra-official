import type { DiscoveryCatalogItem, DiscoveryWorkflow, PricingTier } from '../types';

export type AgentId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type BudgetPolicy = 'strict_free' | 'open_source_only' | 'freemium_ok' | 'any';

export interface DiscoveryRunFilters {
  budgetPolicy?: BudgetPolicy;
  beginnerFriendlyOnly?: boolean;
}

export interface TaskUnderstandingOutput {
  coreGoal: string;
  taskSlugs: string[];
  keywords: string[];
  inputConstraints: {
    fileType: string | null;
    minPages: number | null;
    maxDurationMinutes: number | null;
    platform: string | null;
  };
  outputFormat: string | null;
  budgetPolicy: BudgetPolicy;
  excludeFreeTrials: boolean;
  skillLevel: 'beginner' | 'intermediate' | 'advanced';
}

export type CapabilityMatchStatus =
  | 'full_match'
  | 'partial_match'
  | 'workflow_component'
  | 'fails_capacity';

export interface CapabilityAuditEntry {
  slug: string;
  name: string;
  status: CapabilityMatchStatus;
  evidence: string;
  matchesInputFormat: boolean;
  matchesOutputFormat: boolean;
  meetsPageCapacity: boolean;
}

export interface FreePlanAuditEntry {
  slug: string;
  name: string;
  vendor: string;
  pricingTier: PricingTier;
  maxPdfPages: number | null;
  maxFileMb: number | null;
  creditsSummary: string;
  watermark: boolean;
  exportFormats: string[];
  requiresCreditCard: boolean;
  commercialUse: boolean | null;
  privacySummary: string;
}

export interface RejectedToolEntry {
  slug: string;
  name: string;
  vendor: string;
  pricingTier: PricingTier;
  reason: string;
}

export interface RankedOption {
  slug: string;
  name: string;
  vendor: string;
  pricingTier: PricingTier;
  matchScore: number;
  whyItFits: string;
  bestFor: string;
  officialUrl: string;
  pricingUrl: string | null;
  privacyUrl: string | null;
  linkStatus: 'verified_reachable' | 'verified_catalog';
  lastVerifiedAt: string;
}

export interface RecommendedWorkflowStep {
  stepOrder: number;
  itemSlug: string;
  itemName: string;
  pricingTier: PricingTier;
  role: string;
  handoffNote: string;
  officialUrl: string;
  pricingUrl: string | null;
  linkStatus: 'verified_reachable' | 'verified_catalog';
}

export interface RecommendedWorkflow {
  title: string;
  description: string;
  steps: RecommendedWorkflowStep[];
}

export interface LimitationAuditItem {
  slug: string;
  name: string;
  caveats: string[];
  workaround: string | null;
}

export interface AgentTraceStep {
  agentNumber: AgentId;
  name: string;
  status: 'done' | 'skipped';
  durationMs: number;
  summary: string;
  modelUsed: string;
  tracePayload?: unknown;
}

/**
 * Strictly user-agnostic report payload safe for shared Redis caching.
 * Never include user_id, runId, or user bookmark state here.
 */
export interface FinalDiscoveryReport {
  query: string;
  degraded: boolean;
  catalogSource: 'supabase' | 'fallback_seed';
  taskUnderstanding: TaskUnderstandingOutput;
  recommendedOptions: RankedOption[];
  recommendedWorkflow: RecommendedWorkflow | null;
  freePlanMatrix: FreePlanAuditEntry[];
  rejectedAsNotFree: RejectedToolEntry[];
  limitations: LimitationAuditItem[];
  overallHonestyNote: string;
  agentTrace: AgentTraceStep[];
  generatedAt: string;
}

export interface DiscoveryBlackboard {
  query: string;
  filters: DiscoveryRunFilters;
  catalogSource: 'supabase' | 'fallback_seed';
  allItems: DiscoveryCatalogItem[];
  allWorkflows: DiscoveryWorkflow[];
  taskUnderstanding?: TaskUnderstandingOutput;
  candidates: DiscoveryCatalogItem[];
  matchingWorkflows: DiscoveryWorkflow[];
  capabilityAudits: CapabilityAuditEntry[];
  freePlanMatrix: FreePlanAuditEntry[];
  survivingCandidates: DiscoveryCatalogItem[];
  rejectedAsNotFree: RejectedToolEntry[];
  draftOptions: Array<{
    slug: string;
    matchScore: number;
    whyItFits: string;
    bestFor: string;
  }>;
  draftWorkflow: {
    title: string;
    description: string;
    steps: Array<{
      stepOrder: number;
      itemSlug: string;
      role: string;
      handoffNote: string;
    }>;
  } | null;
  limitations: LimitationAuditItem[];
  overallHonestyNote: string;
  verifiedOptions: RankedOption[];
  verifiedWorkflow: RecommendedWorkflow | null;
  degraded: boolean;
  trace: AgentTraceStep[];
}

export type AgentEvent =
  | {
      type: 'agent_start';
      agentNumber: AgentId;
      name: string;
      status: 'running';
      message: string;
      modelUsed: string;
    }
  | {
      type: 'agent_complete';
      agentNumber: AgentId;
      name: string;
      status: 'done';
      durationMs: number;
      summary: string;
      modelUsed: string;
      tracePayload?: unknown;
    }
  | {
      type: 'final_report';
      report: FinalDiscoveryReport;
      cached: boolean;
      totalDurationMs: number;
      runId?: string;
    }
  | {
      type: 'error';
      message: string;
      code: string;
      retryable: boolean;
    };
