import type {
  DiscoveryBlackboard,
  FreePlanAuditEntry,
  RejectedToolEntry,
} from './types';

export async function runFreePlanAuditorAgent(
  blackboard: DiscoveryBlackboard
): Promise<{ modelUsed: string; summary: string }> {
  const task = blackboard.taskUnderstanding!;
  const policy = task.budgetPolicy;
  const beginnerOnly = Boolean(blackboard.filters.beginnerFriendlyOnly);

  const rejected: RejectedToolEntry[] = [];
  const survivors = [];

  for (const item of blackboard.candidates) {
    if (
      task.excludeFreeTrials &&
      (item.pricing_tier === 'free_trial_only' || item.pricing_tier === 'paid_only')
    ) {
      rejected.push({
        slug: item.slug,
        name: item.name,
        vendor: item.vendor,
        pricingTier: item.pricing_tier,
        reason: item.free_plan_limits.requires_credit_card
          ? 'Time-limited trial requiring credit card — excluded under ZEVRA Zero Fake-Free Policy.'
          : 'Time-limited trial or paid-only plan — no permanent free tier.',
      });
      continue;
    }

    if (policy === 'open_source_only' && item.pricing_tier !== 'open_source') {
      rejected.push({
        slug: item.slug,
        name: item.name,
        vendor: item.vendor,
        pricingTier: item.pricing_tier,
        reason: 'Excluded because Open-Source Only filter is active.',
      });
      continue;
    }

    if (beginnerOnly && !item.capabilities.beginner_friendly) {
      rejected.push({
        slug: item.slug,
        name: item.name,
        vendor: item.vendor,
        pricingTier: item.pricing_tier,
        reason: 'Excluded because Beginner-Friendly Only filter is active (requires CLI/local setup).',
      });
      continue;
    }

    survivors.push(item);
  }

  const matrix: FreePlanAuditEntry[] = survivors.map((item) => ({
    slug: item.slug,
    name: item.name,
    vendor: item.vendor,
    pricingTier: item.pricing_tier,
    maxPdfPages: item.free_plan_limits.max_pdf_pages,
    maxFileMb: item.free_plan_limits.max_file_mb,
    creditsSummary: item.free_plan_limits.daily_or_monthly_credits,
    watermark: item.free_plan_limits.watermark,
    exportFormats: item.free_plan_limits.export_formats,
    requiresCreditCard: item.free_plan_limits.requires_credit_card,
    commercialUse: item.free_plan_limits.commercial_use,
    privacySummary: `Trains on data: ${item.privacy_profile.trains_on_user_data}. ${item.privacy_profile.retention_summary}`,
  }));

  blackboard.survivingCandidates = survivors;
  blackboard.freePlanMatrix = matrix;
  blackboard.rejectedAsNotFree = rejected;

  return {
    modelUsed: 'zev-zero-fake-free-policy',
    summary: `${survivors.length} verified free/open/freemium options kept; ${rejected.length} trial/filtered tools blocked.`,
  };
}
