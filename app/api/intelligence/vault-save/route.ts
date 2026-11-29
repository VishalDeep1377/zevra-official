import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { saveToVault, VaultQuotaExceededError } from '@/lib/vault/save-to-vault';

export const dynamic = 'force-dynamic';

const IntelligenceVaultSaveSchema = z.object({
  itemType: z.enum(['thread', 'prompt', 'artifact']).default('artifact'),
  title: z.string().trim().min(1).max(240),
  summary: z.string().trim().max(1000).optional().default(''),
  contentMd: z.string().max(250_000).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(16).optional().default([]),
  dedupeKey: z.string().trim().max(200).optional().nullable(),
  payload: z.record(z.string(), z.unknown()).optional().default({}),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = IntelligenceVaultSaveSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request.', details: parsed.error.issues.map((i) => i.message) },
      { status: 400 }
    );
  }

  const { itemType, title, summary, contentMd, tags, dedupeKey, payload } = parsed.data;

  const resolvedDedupeKey =
    dedupeKey ??
    `intelligence:${itemType}:${title.slice(0, 60).toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

  try {
    const result = await saveToVault(supabase, user.id, {
      pillarKey: 'intelligence',
      itemType,
      title,
      summary,
      contentMd: contentMd ?? null,
      tags,
      sourceUrl: '/dashboard/intelligence',
      dedupeKey: resolvedDedupeKey,
      payload,
    });

    return NextResponse.json(
      { item: result.item, quota: result.quota, deduplicated: result.deduplicated },
      { status: result.deduplicated ? 200 : 201 }
    );
  } catch (err) {
    if (err instanceof VaultQuotaExceededError) {
      return NextResponse.json(
        { error: err.message, quota: err.quota },
        { status: 413 }
      );
    }
    console.error('[intelligence/vault-save POST]', err);
    return NextResponse.json({ error: 'Failed to save to Knowledge Vault.' }, { status: 500 });
  }
}
