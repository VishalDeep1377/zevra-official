import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getUserDiscoveryBookmarks } from '@/features/discovery/services/catalog-repository';
import { createClient } from '@/lib/supabase/server';
import { saveToVault, VaultQuotaExceededError } from '@/lib/vault/save-to-vault';

const BookmarkBodySchema = z.object({
  itemSlug: z.string().trim().min(1).max(120),
  // Optional enriched fields — when present, also save to Knowledge Vault
  title: z.string().trim().max(240).optional(),
  summary: z.string().trim().max(1000).optional(),
  contentMd: z.string().max(50_000).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(16).optional(),
  saveToVaultFlag: z.boolean().optional().default(false),
});

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const bookmarks = await getUserDiscoveryBookmarks(user.id);
  return NextResponse.json({ bookmarks });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = BookmarkBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid itemSlug.' }, { status: 400 });
  }

  const { itemSlug, title, summary, contentMd, tags, saveToVaultFlag } = parsed.data;

  // 1. Always upsert into discovery_bookmarks (unchanged behaviour)
  const { error } = await supabase
    .from('discovery_bookmarks')
    .upsert(
      { user_id: user.id, item_slug: itemSlug },
      { onConflict: 'user_id,item_slug' }
    );

  if (error) {
    return NextResponse.json(
      { error: 'Bookmarks table not migrated yet. Apply 003_discovery_hub.sql.' },
      { status: 503 }
    );
  }

  // 2. Optionally also save to Knowledge Vault
  let vaultItem = null;
  let quotaWarning = null;

  if (saveToVaultFlag && title) {
    try {
      const result = await saveToVault(supabase, user.id, {
        pillarKey: 'discovery',
        itemType: 'tool_bookmark',
        title,
        summary: summary ?? `Bookmarked tool: ${itemSlug}`,
        contentMd: contentMd ?? null,
        tags: tags ?? [itemSlug],
        sourceUrl: '/dashboard/discovery',
        dedupeKey: `discovery:bookmark:${itemSlug}`,
        payload: { itemSlug, bookmarkedAt: new Date().toISOString() },
      });
      vaultItem = result.item;
    } catch (err) {
      if (err instanceof VaultQuotaExceededError) {
        quotaWarning = { code: 'VAULT_QUOTA_EXCEEDED', quota: err.quota };
      }
      // Non-fatal: bookmark still succeeds even if vault save fails
    }
  }

  return NextResponse.json({
    ok: true,
    itemSlug,
    vaultItem,
    quotaWarning,
  });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = BookmarkBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid itemSlug.' }, { status: 400 });
  }

  const { error } = await supabase
    .from('discovery_bookmarks')
    .delete()
    .eq('user_id', user.id)
    .eq('item_slug', parsed.data.itemSlug);

  if (error) {
    return NextResponse.json(
      { error: 'Unable to remove bookmark.' },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, itemSlug: parsed.data.itemSlug });
}
