import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { buildRateLimitHeaders, checkRateLimit } from '@/lib/ratelimit';
import { CareerExportVaultSchema } from '@/features/community/schemas';
import { logCommunityActivityNonFatal } from '@/features/community/services/community-repository';
import { saveToVault, VaultQuotaExceededError } from '@/lib/vault/save-to-vault';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit('dashboardApi', user.id);
    if (!rl.success) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rl.retryAfter}s.` },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = CareerExportVaultSchema.safeParse(rawBody);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
      return NextResponse.json({ error: 'Validation failed.', details }, { status: 422 });
    }

    const { kind, title, summary, contentMd, tags, reportId } = parsed.data;

    const itemType = kind === 'roadmap' ? 'career_audit' : 'scorecard';
    const dedupeKey = reportId
      ? `community:${itemType}:${reportId}`
      : `community:${itemType}:${title.slice(0, 60).toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

    let result;
    try {
      result = await saveToVault(supabase, user.id, {
        pillarKey: 'community',
        itemType,
        title,
        summary,
        contentMd,
        tags,
        sourceUrl: '/dashboard/community/studio',
        dedupeKey,
        payload: {
          careerExportKind: kind,
          reportId: reportId ?? null,
          exportedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      if (err instanceof VaultQuotaExceededError) {
        return NextResponse.json(
          { error: err.message, quota: err.quota },
          { status: 413 }
        );
      }
      throw err;
    }

    await logCommunityActivityNonFatal({
      user,
      action: 'career_exported_to_vault',
      metadata: {
        vault_item_id: String(result.item.id),
        kind,
        title,
        deduplicated: String(result.deduplicated),
      },
    });

    return NextResponse.json({ item: result.item, quota: result.quota }, { status: result.deduplicated ? 200 : 201 });
  } catch (err) {
    console.error('[career/export-vault POST]', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
