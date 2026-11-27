import { createHash } from 'node:crypto';
import { getRedisClient } from '@/lib/ratelimit';
import type {
  DiscoveryBlackboard,
  RankedOption,
  RecommendedWorkflow,
} from './types';

function isSafePublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;

    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }

    // Reject private IPv4 ranges
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      const parts = host.split('.').map(Number);
      if (
        parts[0] === 10 ||
        parts[0] === 127 ||
        (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
        (parts[0] === 192 && parts[1] === 168) ||
        (parts[0] === 169 && parts[1] === 254)
      ) {
        return false;
      }
    }

    // Reject IPv6 literal ULA / link-local
    if (host.startsWith('[') && (host.includes('fe80') || host.includes('fc') || host.includes('fd'))) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

async function checkUrlReachability(
  url: string,
  signal?: AbortSignal
): Promise<'verified_reachable' | 'verified_catalog'> {
  if (!isSafePublicHttpsUrl(url)) {
    return 'verified_catalog';
  }

  const redis = getRedisClient();
  const cacheKey = `discovery:url-check:v1:${createHash('sha256').update(url).digest('hex').slice(0, 24)}`;

  if (redis) {
    try {
      const cached = await redis.get<string>(cacheKey);
      if (cached === 'verified_reachable' || cached === 'verified_catalog') {
        return cached;
      }
    } catch {
      // Non-fatal Redis error
    }
  }

  let status: 'verified_reachable' | 'verified_catalog' = 'verified_catalog';
  try {
    const timeoutSignal = AbortSignal.timeout(2000);
    const combinedSignal = signal
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal;

    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      signal: combinedSignal,
    });

    if (res.status >= 200 && res.status < 400) {
      status = 'verified_reachable';
    }
  } catch {
    status = 'verified_catalog';
  }

  if (redis) {
    try {
      await redis.set(cacheKey, status, { ex: 86400 });
    } catch {
      // Non-fatal Redis error
    }
  }

  return status;
}

export async function runOfficialLinkVerifierAgent(
  blackboard: DiscoveryBlackboard,
  signal?: AbortSignal
): Promise<{ modelUsed: string; summary: string }> {
  const catalogBySlug = new Map(blackboard.allItems.map((item) => [item.slug, item]));

  const slugsToVerify = new Set<string>();
  for (const opt of blackboard.draftOptions) {
    slugsToVerify.add(opt.slug);
  }
  if (blackboard.draftWorkflow) {
    for (const step of blackboard.draftWorkflow.steps) {
      slugsToVerify.add(step.itemSlug);
    }
  }

  const urlsToCheck: Array<{ slug: string; url: string }> = [];
  for (const slug of slugsToVerify) {
    const item = catalogBySlug.get(slug);
    if (item && isSafePublicHttpsUrl(item.official_url)) {
      urlsToCheck.push({ slug, url: item.official_url });
    }
  }

  const checkResults = await Promise.allSettled(
    urlsToCheck.map(async ({ slug, url }) => ({
      slug,
      status: await checkUrlReachability(url, signal),
    }))
  );

  const linkStatusBySlug = new Map<string, 'verified_reachable' | 'verified_catalog'>();
  for (const r of checkResults) {
    if (r.status === 'fulfilled') {
      linkStatusBySlug.set(r.value.slug, r.value.status);
    }
  }

  const verifiedOptions: RankedOption[] = [];
  for (const opt of blackboard.draftOptions) {
    const item = catalogBySlug.get(opt.slug);
    if (!item || !isSafePublicHttpsUrl(item.official_url)) continue;

    verifiedOptions.push({
      slug: item.slug,
      name: item.name,
      vendor: item.vendor,
      pricingTier: item.pricing_tier,
      matchScore: opt.matchScore,
      whyItFits: opt.whyItFits,
      bestFor: opt.bestFor,
      officialUrl: item.official_url,
      pricingUrl: item.pricing_url && isSafePublicHttpsUrl(item.pricing_url) ? item.pricing_url : null,
      privacyUrl: item.privacy_url && isSafePublicHttpsUrl(item.privacy_url) ? item.privacy_url : null,
      linkStatus: linkStatusBySlug.get(item.slug) ?? 'verified_catalog',
      lastVerifiedAt: item.last_verified_at,
    });
  }

  let verifiedWorkflow: RecommendedWorkflow | null = null;
  if (blackboard.draftWorkflow) {
    const steps = blackboard.draftWorkflow.steps
      .map((step) => {
        const item = catalogBySlug.get(step.itemSlug);
        if (!item || !isSafePublicHttpsUrl(item.official_url)) return null;
        return {
          stepOrder: step.stepOrder,
          itemSlug: item.slug,
          itemName: item.name,
          pricingTier: item.pricing_tier,
          role: step.role,
          handoffNote: step.handoffNote,
          officialUrl: item.official_url,
          pricingUrl:
            item.pricing_url && isSafePublicHttpsUrl(item.pricing_url) ? item.pricing_url : null,
          linkStatus: linkStatusBySlug.get(item.slug) ?? 'verified_catalog',
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    if (steps.length >= 2) {
      verifiedWorkflow = {
        title: blackboard.draftWorkflow.title,
        description: blackboard.draftWorkflow.description,
        steps,
      };
    }
  }

  blackboard.verifiedOptions = verifiedOptions;
  blackboard.verifiedWorkflow = verifiedWorkflow;

  const reachableCount = Array.from(linkStatusBySlug.values()).filter(
    (s) => s === 'verified_reachable'
  ).length;

  return {
    modelUsed: 'db-whitelist + ssrf-safe-head',
    summary: `Grounded ${verifiedOptions.length} official URL(s) from verified catalog (${reachableCount} live HEAD reachable).`,
  };
}
