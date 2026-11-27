import { z } from 'zod';
import { generateStructuredJson } from './gemini-client';
import type { DiscoveryBlackboard, LimitationAuditItem } from './types';

const LimitationCriticSchema = z.object({
  limitations: z
    .array(
      z.object({
        slug: z.string(),
        caveats: z.array(z.string().min(6)).min(1).max(3),
        workaround: z.string().nullable(),
      })
    )
    .min(1)
    .max(5),
  overallHonestyNote: z.string().min(12),
});

function deterministicLimitations(blackboard: DiscoveryBlackboard): {
  limitations: LimitationAuditItem[];
  overallHonestyNote: string;
} {
  const bySlug = new Map(blackboard.survivingCandidates.map((c) => [c.slug, c]));
  const auditBySlug = new Map(blackboard.capabilityAudits.map((a) => [a.slug, a]));

  const limitations: LimitationAuditItem[] = blackboard.draftOptions.map((opt) => {
    const item = bySlug.get(opt.slug);
    const cap = auditBySlug.get(opt.slug);
    const caveats: string[] = [];

    if (item) {
      caveats.push(item.free_plan_limits.summary);
      if (item.free_plan_limits.watermark) {
        caveats.push('Free exports include vendor branding/watermark.');
      }
      if (item.privacy_profile.trains_on_user_data === 'yes') {
        caveats.push('Free tier may use prompts/inputs for model improvement.');
      }
      if (cap && cap.status !== 'full_match') {
        caveats.push(cap.evidence);
      }
    }

    return {
      slug: opt.slug,
      name: item?.name ?? opt.slug,
      caveats: caveats.slice(0, 3),
      workaround: blackboard.draftWorkflow
        ? 'Combine with the recommended 2-step free workflow above to bypass single-tool limits.'
        : null,
    };
  });

  const excludedCount = blackboard.rejectedAsNotFree.length;
  const overallHonestyNote =
    excludedCount > 0
      ? `${excludedCount} popular trial/paid tool(s) were automatically excluded so you do not hit surprise credit-card paywalls.`
      : 'All surfaced tools have a verified free, open-source, or freemium tier with documented limits.';

  return { limitations, overallHonestyNote };
}

export async function runLimitationCriticAgent(
  blackboard: DiscoveryBlackboard,
  signal?: AbortSignal
): Promise<{ modelUsed: string; summary: string }> {
  if (blackboard.draftOptions.length === 0) {
    blackboard.limitations = [];
    blackboard.overallHonestyNote =
      'No verified free options matched every active constraint. Try relaxing one filter.';
    return {
      modelUsed: 'deterministic-critic',
      summary: 'No options to audit.',
    };
  }

  const bySlug = new Map(blackboard.survivingCandidates.map((c) => [c.slug, c]));
  const auditBySlug = new Map(blackboard.capabilityAudits.map((a) => [a.slug, a]));

  const picksContext = blackboard.draftOptions.map((opt) => {
    const item = bySlug.get(opt.slug);
    return {
      slug: opt.slug,
      name: item?.name ?? opt.slug,
      pricingTier: item?.pricing_tier ?? 'freemium',
      freePlanLimits: item?.free_plan_limits,
      privacy: item?.privacy_profile,
      capabilityAudit: auditBySlug.get(opt.slug)?.evidence,
    };
  });

  const res = await generateStructuredJson({
    role: 'lite',
    signal,
    temperature: 0.15,
    schema: LimitationCriticSchema,
    systemInstruction:
      'You are Agent 06 (Adversarial Limitation Critic) for ZEVRA Discovery. Challenge the recommended tools using ONLY the verified freePlanLimits, privacy, and capabilityAudit facts. Surface concrete real-world caveats (non-renewing credits, watermarks, page caps, manual steps, data training) and practical workarounds. Never invent limits.',
    prompt: JSON.stringify({
      userGoal: blackboard.taskUnderstanding?.coreGoal,
      picks: picksContext,
      workflow: blackboard.draftWorkflow,
      excludedTrialCount: blackboard.rejectedAsNotFree.length,
    }),
  });

  if (res.ok) {
    const validSlugs = new Set(blackboard.draftOptions.map((o) => o.slug));
    const cleaned = res.data.limitations
      .filter((l) => validSlugs.has(l.slug))
      .map((l) => ({
        slug: l.slug,
        name: bySlug.get(l.slug)?.name ?? l.slug,
        caveats: l.caveats,
        workaround: l.workaround,
      }));

    if (cleaned.length > 0) {
      blackboard.limitations = cleaned;
      blackboard.overallHonestyNote = res.data.overallHonestyNote;
      return {
        modelUsed: res.modelUsed,
        summary: `Audited ${cleaned.length} recommendation(s) for hidden caps, watermarks, and privacy caveats.`,
      };
    }
  }

  blackboard.degraded = true;
  const fallback = deterministicLimitations(blackboard);
  blackboard.limitations = fallback.limitations;
  blackboard.overallHonestyNote = fallback.overallHonestyNote;
  return {
    modelUsed: 'deterministic-critic',
    summary: `Surfaced ${fallback.limitations.length} verified limitation audit(s) via deterministic fallback.`,
  };
}
