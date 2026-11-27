import { createHash } from 'node:crypto';
import { getRedisClient } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';
import { loadDiscoveryCatalog } from '../services/catalog-repository';
import { runTaskUnderstandingAgent } from './01-task-understanding';
import { runToolDiscoveryAgent } from './02-tool-discovery';
import { runCapabilityVerifierAgent } from './03-capability-verifier';
import { runFreePlanAuditorAgent } from './04-free-plan-auditor';
import { runOptionRankerAgent } from './05-option-ranker';
import { runLimitationCriticAgent } from './06-limitation-critic';
import { runOfficialLinkVerifierAgent } from './07-official-link-verifier';
import type {
  AgentEvent,
  AgentId,
  DiscoveryBlackboard,
  DiscoveryRunFilters,
  FinalDiscoveryReport,
} from './types';

const REPORT_CACHE_TTL_SECONDS = 6 * 60 * 60; // 6 hours

function buildReportCacheKey(query: string, filters: DiscoveryRunFilters): string {
  const normalized = JSON.stringify({
    q: query.trim().toLowerCase().replace(/\s+/g, ' '),
    budgetPolicy: filters.budgetPolicy ?? 'auto',
    beginnerFriendlyOnly: Boolean(filters.beginnerFriendlyOnly),
  });
  const hash = createHash('sha256').update(normalized).digest('hex').slice(0, 32);
  return `discovery:report:v1:${hash}`;
}

async function persistRunNonFatal(params: {
  userId: string;
  workspaceId: string | null;
  query: string;
  filters: DiscoveryRunFilters;
  report: FinalDiscoveryReport;
  cached: boolean;
  totalDurationMs: number;
}): Promise<string | undefined> {
  try {
    const supabase = await createClient();
    const { data: runRow } = await supabase
      .from('discovery_agent_runs')
      .insert({
        user_id: params.userId,
        workspace_id: params.workspaceId,
        query: params.query,
        filters: params.filters,
        agent_trace: params.report.agentTrace,
        final_result: params.report,
        cached: params.cached,
        total_duration_ms: params.totalDurationMs,
      })
      .select('id')
      .maybeSingle();

    if (params.workspaceId) {
      await supabase.from('pillar_activity_logs').insert({
        user_id: params.userId,
        workspace_id: params.workspaceId,
        pillar_key: 'discovery',
        action: 'discovery_7_agent_search',
        metadata: {
          query: params.query.slice(0, 140),
          cached: params.cached,
          degraded: params.report.degraded,
          recommendedCount: params.report.recommendedOptions.length,
        },
      });
    }

    return runRow?.id ? String(runRow.id) : undefined;
  } catch {
    // Non-fatal in local dev if migration 003 hasn't been applied yet
    return undefined;
  }
}

export async function executeDiscoveryPipeline(params: {
  query: string;
  filters: DiscoveryRunFilters;
  userId: string;
  workspaceId: string | null;
  signal?: AbortSignal;
  emit: (event: AgentEvent) => void;
}): Promise<FinalDiscoveryReport> {
  const startedAt = Date.now();
  const cacheKey = buildReportCacheKey(params.query, params.filters);
  const redis = getRedisClient();

  // 1. Check shared Upstash Redis cache (strictly user-agnostic payload)
  if (redis) {
    try {
      const cachedReport = await redis.get<FinalDiscoveryReport>(cacheKey);
      if (cachedReport && !cachedReport.degraded) {
        for (const step of cachedReport.agentTrace) {
          if (params.signal?.aborted) {
            throw new DOMException('Aborted', 'AbortError');
          }
          params.emit({
            type: 'agent_start',
            agentNumber: step.agentNumber,
            name: step.name,
            status: 'running',
            message: 'Restoring verified trace from Redis cache...',
            modelUsed: 'redis-cache',
          });
          params.emit({
            type: 'agent_complete',
            agentNumber: step.agentNumber,
            name: step.name,
            status: 'done',
            durationMs: 0,
            summary: step.summary,
            modelUsed: `${step.modelUsed} (cached)`,
            tracePayload: step.tracePayload,
          });
        }

        const totalDurationMs = Date.now() - startedAt;
        const runId = await persistRunNonFatal({
          userId: params.userId,
          workspaceId: params.workspaceId,
          query: params.query,
          filters: params.filters,
          report: cachedReport,
          cached: true,
          totalDurationMs,
        });

        params.emit({
          type: 'final_report',
          report: cachedReport,
          cached: true,
          totalDurationMs,
          runId,
        });

        return cachedReport;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err;
    }
  }

  // 2. Load verified catalog (Supabase or local fallback seed)
  const catalog = await loadDiscoveryCatalog();

  const blackboard: DiscoveryBlackboard = {
    query: params.query,
    filters: params.filters,
    catalogSource: catalog.source,
    allItems: catalog.items,
    allWorkflows: catalog.workflows,
    candidates: [],
    matchingWorkflows: [],
    capabilityAudits: [],
    freePlanMatrix: [],
    survivingCandidates: [],
    rejectedAsNotFree: [],
    draftOptions: [],
    draftWorkflow: null,
    limitations: [],
    overallHonestyNote: '',
    verifiedOptions: [],
    verifiedWorkflow: null,
    degraded: false,
    trace: [],
  };

  const steps: Array<{
    agentNumber: AgentId;
    name: string;
    startMessage: string;
    initialModel: string;
    run: () => Promise<{ modelUsed: string; summary: string }>;
    getTracePayload: () => unknown;
  }> = [
    {
      agentNumber: 1,
      name: 'Task Understanding',
      startMessage: 'Extracting core goal, file constraints, and free-tier policy...',
      initialModel: process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite',
      run: () => runTaskUnderstandingAgent(blackboard, params.signal),
      getTracePayload: () => blackboard.taskUnderstanding,
    },
    {
      agentNumber: 2,
      name: 'Tool Discovery',
      startMessage: 'Querying verified catalog items and multi-tool workflow templates...',
      initialModel: `verified-db (${blackboard.catalogSource})`,
      run: () => runToolDiscoveryAgent(blackboard),
      getTracePayload: () => ({
        candidateSlugs: blackboard.candidates.map((c) => c.slug),
        workflowSlugs: blackboard.matchingWorkflows.map((w) => w.slug),
      }),
    },
    {
      agentNumber: 3,
      name: 'Capability Verifier',
      startMessage: 'Auditing page caps, context windows, and input/output formats...',
      initialModel: 'deterministic-spec-engine',
      run: () => runCapabilityVerifierAgent(blackboard),
      getTracePayload: () => blackboard.capabilityAudits,
    },
    {
      agentNumber: 4,
      name: 'Free-Plan Auditor',
      startMessage: 'Enforcing Zero Fake-Free Policy and building restriction matrix...',
      initialModel: 'zev-zero-fake-free-policy',
      run: () => runFreePlanAuditorAgent(blackboard),
      getTracePayload: () => ({
        kept: blackboard.survivingCandidates.map((c) => c.slug),
        rejected: blackboard.rejectedAsNotFree,
      }),
    },
    {
      agentNumber: 5,
      name: 'Option Ranker',
      startMessage: 'Ranking surviving options and composing 2-step free workflows...',
      initialModel: process.env.GEMINI_FLASH_MODEL || 'gemini-3.8-flash',
      run: () => runOptionRankerAgent(blackboard, params.signal),
      getTracePayload: () => ({
        options: blackboard.draftOptions,
        workflow: blackboard.draftWorkflow,
      }),
    },
    {
      agentNumber: 6,
      name: 'Limitation Critic',
      startMessage: 'Adversarially checking recommendations for hidden limits and privacy caveats...',
      initialModel: process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite',
      run: () => runLimitationCriticAgent(blackboard, params.signal),
      getTracePayload: () => ({
        limitations: blackboard.limitations,
        overallHonestyNote: blackboard.overallHonestyNote,
      }),
    },
    {
      agentNumber: 7,
      name: 'Official Link Verifier',
      startMessage: 'Grounding official URLs against catalog whitelist and checking reachability...',
      initialModel: 'db-whitelist + ssrf-safe-head',
      run: () => runOfficialLinkVerifierAgent(blackboard, params.signal),
      getTracePayload: () =>
        blackboard.verifiedOptions.map((o) => ({
          slug: o.slug,
          officialUrl: o.officialUrl,
          linkStatus: o.linkStatus,
        })),
    },
  ];

  for (const step of steps) {
    if (params.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    params.emit({
      type: 'agent_start',
      agentNumber: step.agentNumber,
      name: step.name,
      status: 'running',
      message: step.startMessage,
      modelUsed: step.initialModel,
    });

    const stepStart = Date.now();
    const result = await step.run();
    const durationMs = Date.now() - stepStart;

    if (params.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const tracePayload = step.getTracePayload();

    blackboard.trace.push({
      agentNumber: step.agentNumber,
      name: step.name,
      status: 'done',
      durationMs,
      summary: result.summary,
      modelUsed: result.modelUsed,
      tracePayload,
    });

    params.emit({
      type: 'agent_complete',
      agentNumber: step.agentNumber,
      name: step.name,
      status: 'done',
      durationMs,
      summary: result.summary,
      modelUsed: result.modelUsed,
      tracePayload,
    });
  }

  const report: FinalDiscoveryReport = {
    query: params.query,
    degraded: blackboard.degraded,
    catalogSource: blackboard.catalogSource,
    taskUnderstanding: blackboard.taskUnderstanding!,
    recommendedOptions: blackboard.verifiedOptions,
    recommendedWorkflow: blackboard.verifiedWorkflow,
    freePlanMatrix: blackboard.freePlanMatrix,
    rejectedAsNotFree: blackboard.rejectedAsNotFree,
    limitations: blackboard.limitations,
    overallHonestyNote: blackboard.overallHonestyNote,
    agentTrace: blackboard.trace,
    generatedAt: new Date().toISOString(),
  };

  // Adjustment 1: Cache ONLY non-degraded reports so 429 fallbacks never poison shared Redis cache.
  if (redis && !report.degraded) {
    try {
      await redis.set(cacheKey, report, { ex: REPORT_CACHE_TTL_SECONDS });
    } catch {
      // Non-fatal Redis write error
    }
  }

  const totalDurationMs = Date.now() - startedAt;
  const runId = await persistRunNonFatal({
    userId: params.userId,
    workspaceId: params.workspaceId,
    query: params.query,
    filters: params.filters,
    report,
    cached: false,
    totalDurationMs,
  });

  params.emit({
    type: 'final_report',
    report,
    cached: false,
    totalDurationMs,
    runId,
  });

  return report;
}
