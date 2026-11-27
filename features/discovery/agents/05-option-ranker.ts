import { z } from 'zod';
import { generateStructuredJson } from './gemini-client';
import type { DiscoveryBlackboard } from './types';

const OptionRankerSchema = z.object({
  options: z
    .array(
      z.object({
        slug: z.string(),
        matchScore: z.number().int().min(1).max(100),
        whyItFits: z.string().min(8),
        bestFor: z.string().min(4),
      })
    )
    .min(1)
    .max(5),
  workflow: z
    .object({
      title: z.string().min(5),
      description: z.string().min(10),
      steps: z
        .array(
          z.object({
            stepOrder: z.number().int().min(1).max(4),
            itemSlug: z.string(),
            role: z.string().min(3),
            handoffNote: z.string().min(8),
          })
        )
        .min(2)
        .max(3),
    })
    .nullable(),
});

function deterministicRank(blackboard: DiscoveryBlackboard) {
  const auditBySlug = new Map(blackboard.capabilityAudits.map((a) => [a.slug, a]));
  const statusWeight: Record<string, number> = {
    full_match: 40,
    workflow_component: 26,
    partial_match: 16,
    fails_capacity: 2,
  };
  const tierWeight: Record<string, number> = {
    truly_free: 18,
    open_source: 18,
    freemium: 10,
    free_trial_only: 0,
    paid_only: 0,
  };

  const ranked = [...blackboard.survivingCandidates]
    .sort((a, b) => {
      const aStat = auditBySlug.get(a.slug)?.status ?? 'partial_match';
      const bStat = auditBySlug.get(b.slug)?.status ?? 'partial_match';
      const aScore =
        (statusWeight[aStat] ?? 10) +
        (tierWeight[a.pricing_tier] ?? 0) +
        a.reliability_score * 0.35;
      const bScore =
        (statusWeight[bStat] ?? 10) +
        (tierWeight[b.pricing_tier] ?? 0) +
        b.reliability_score * 0.35;
      return bScore - aScore;
    })
    .slice(0, 4);

  blackboard.draftOptions = ranked.map((item, idx) => {
    const audit = auditBySlug.get(item.slug);
    return {
      slug: item.slug,
      matchScore: Math.max(55, 96 - idx * 8),
      whyItFits: audit?.evidence || item.tagline,
      bestFor: item.category,
    };
  });

  const wf = blackboard.matchingWorkflows[0] ?? null;
  blackboard.draftWorkflow = wf
    ? {
        title: wf.title,
        description: wf.description,
        steps: wf.steps.map((s) => ({
          stepOrder: s.stepOrder,
          itemSlug: s.itemSlug,
          role: s.role,
          handoffNote: s.handoffNote,
        })),
      }
    : null;
}

export async function runOptionRankerAgent(
  blackboard: DiscoveryBlackboard,
  signal?: AbortSignal
): Promise<{ modelUsed: string; summary: string }> {
  const survivingSlugs = new Set(blackboard.survivingCandidates.map((c) => c.slug));
  const auditBySlug = new Map(blackboard.capabilityAudits.map((a) => [a.slug, a]));

  if (blackboard.survivingCandidates.length === 0) {
    blackboard.draftOptions = [];
    blackboard.draftWorkflow = null;
    return {
      modelUsed: 'deterministic-ranker',
      summary: 'No surviving free tools matched active filters.',
    };
  }

  const candidateSummary = blackboard.survivingCandidates.map((item) => ({
    slug: item.slug,
    name: item.name,
    pricingTier: item.pricing_tier,
    category: item.category,
    capabilityStatus: auditBySlug.get(item.slug)?.status ?? 'partial_match',
    capabilityEvidence: auditBySlug.get(item.slug)?.evidence ?? '',
    freeLimits: item.free_plan_limits.summary,
    outputs: item.capabilities.output_formats,
    reliability: item.reliability_score,
  }));

  const workflowTemplates = blackboard.matchingWorkflows.map((wf) => ({
    title: wf.title,
    description: wf.description,
    steps: wf.steps,
  }));

  const res = await generateStructuredJson({
    role: 'flash',
    signal,
    temperature: 0.2,
    schema: OptionRankerSchema,
    systemInstruction:
      'You are Agent 05 (Option Ranker & Strategist) for ZEVRA Discovery. Select 3 to 4 best options ONLY from the provided verified surviving candidates (use exact slug strings). If no single free tool satisfies all input+output constraints cleanly (e.g., 100-page PDF -> slides), propose a 2-step free workflow using exact surviving itemSlug values. Never invent tools or slugs.',
    prompt: JSON.stringify({
      userGoal: blackboard.taskUnderstanding,
      candidates: candidateSummary,
      curatedWorkflowTemplates: workflowTemplates,
    }),
  });

  if (res.ok) {
    const validOptions = res.data.options.filter((opt) => survivingSlugs.has(opt.slug));
    if (validOptions.length > 0) {
      blackboard.draftOptions = validOptions;
      if (
        res.data.workflow &&
        res.data.workflow.steps.every((step) => survivingSlugs.has(step.itemSlug))
      ) {
        blackboard.draftWorkflow = res.data.workflow;
      } else {
        const wf = blackboard.matchingWorkflows[0] ?? null;
        blackboard.draftWorkflow = wf
          ? {
              title: wf.title,
              description: wf.description,
              steps: wf.steps,
            }
          : null;
      }

      return {
        modelUsed: res.modelUsed,
        summary: `Ranked ${validOptions.length} verified option(s)${blackboard.draftWorkflow ? ' + 2-step free workflow' : ''}.`,
      };
    }
  }

  blackboard.degraded = true;
  deterministicRank(blackboard);
  return {
    modelUsed: 'deterministic-ranker',
    summary: `Ranked ${blackboard.draftOptions.length} verified option(s) via deterministic fallback.`,
  };
}
