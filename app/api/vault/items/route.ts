import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveWorkspaceId } from '@/features/discovery/services/catalog-repository';
import { getUserVaultItems } from '@/features/vault/services/vault-repository';
import type { VaultSortOrder } from '@/features/vault/types';
import type { PillarKey } from '@/lib/pillars/registry';
import { createClient } from '@/lib/supabase/server';
import { ALL_PILLAR_KEYS, getUserVaultQuota } from '@/lib/vault/quota';
import { saveToVault, VaultQuotaExceededError } from '@/lib/vault/save-to-vault';

const PILLAR_ENUM = z.enum([
  ALL_PILLAR_KEYS[0],
  ALL_PILLAR_KEYS[1],
  ALL_PILLAR_KEYS[2],
  ALL_PILLAR_KEYS[3],
  ALL_PILLAR_KEYS[4],
  ALL_PILLAR_KEYS[5],
  ALL_PILLAR_KEYS[6],
  ALL_PILLAR_KEYS[7],
]);

const PostVaultBodySchema = z
  .object({
    // v2 fields
    pillarKey: PILLAR_ENUM.optional(),
    itemType: z.string().trim().min(1).max(60).optional(),
    contentMd: z.string().max(250_000).optional().nullable(),
    isPinned: z.boolean().optional(),
    sourceUrl: z.string().trim().max(500).optional().nullable(),
    dedupeKey: z.string().trim().min(1).max(200).optional().nullable(),
    // legacy fields (backwards compatibility)
    sourcePillar: PILLAR_ENUM.optional(),
    itemKind: z.string().trim().min(1).max(60).optional(),
    // shared fields
    title: z.string().trim().min(1).max(240),
    summary: z.string().trim().max(1000).optional().default(''),
    tags: z.array(z.string().trim().min(1).max(40)).max(16).default([]),
    payload: z.record(z.string(), z.unknown()).optional().default({}),
  })
  .refine((data) => Boolean(data.pillarKey || data.sourcePillar), {
    message: 'Either pillarKey or sourcePillar is required.',
  });

const PatchVaultBodySchema = z.object({
  id: z.string().uuid(),
  isPinned: z.boolean().optional(),
  title: z.string().trim().min(1).max(240).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(16).optional(),
});

const DeleteVaultBodySchema = z.union([
  z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }),
  z.object({ clearUnpinnedPillar: PILLAR_ENUM }),
]);

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const pillarParam = searchParams.get('pillar');
  const pillar = ALL_PILLAR_KEYS.includes(pillarParam as PillarKey)
    ? (pillarParam as PillarKey)
    : undefined;

  const q = searchParams.get('q') ?? undefined;
  const pinned = searchParams.get('pinned') === 'true' ? true : undefined;
  const sortParam = searchParams.get('sort');
  const sort: VaultSortOrder =
    sortParam === 'oldest' || sortParam === 'largest' ? sortParam : 'newest';

  const result = await getUserVaultItems(user.id, { pillar, q, pinned, sort });
  return NextResponse.json(result);
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PostVaultBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid vault item payload.' },
      { status: 400 }
    );
  }

  const pillarKey = (parsed.data.pillarKey ?? parsed.data.sourcePillar)!;
  const itemType = parsed.data.itemType ?? parsed.data.itemKind ?? 'note';
  const workspaceId = await getActiveWorkspaceId(user.id);

  try {
    const { item, quota, deduplicated } = await saveToVault(supabase, user.id, {
      pillarKey,
      itemType,
      title: parsed.data.title,
      summary: parsed.data.summary,
      contentMd: parsed.data.contentMd ?? null,
      payload: parsed.data.payload,
      tags: parsed.data.tags,
      isPinned: parsed.data.isPinned ?? false,
      sourceUrl: parsed.data.sourceUrl ?? null,
      dedupeKey: parsed.data.dedupeKey ?? null,
      workspaceId,
    });

    if (workspaceId) {
      try {
        await supabase.from('pillar_activity_logs').insert({
          user_id: user.id,
          workspace_id: workspaceId,
          pillar_key: pillarKey,
          action: 'saved_to_vault',
          metadata: {
            vaultItemId: item.id,
            itemType,
            deduplicated,
            title: parsed.data.title.slice(0, 140),
          },
        });
      } catch {
        // Non-fatal activity log error
      }
    }

    return NextResponse.json({ item, quota, deduplicated }, { status: 201 });
  } catch (err) {
    if (err instanceof VaultQuotaExceededError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          quota: err.quota,
          incomingBytes: err.incomingBytes,
        },
        { status: 413 }
      );
    }

    console.error('[vault/items POST]', err);
    return NextResponse.json(
      {
        error: 'Knowledge Vault table not migrated yet. Apply 012_knowledge_vault_v2.sql.',
      },
      { status: 503 }
    );
  }
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PatchVaultBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid update payload.' },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = {};
  if (typeof parsed.data.isPinned === 'boolean') updates.is_pinned = parsed.data.isPinned;
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.tags !== undefined) updates.tags = parsed.data.tags;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No fields to update.' }, { status: 400 });
  }

  const { data: item, error } = await supabase
    .from('knowledge_vault_items')
    .update(updates)
    .eq('id', parsed.data.id)
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (error || !item) {
    return NextResponse.json({ error: 'Unable to update vault item.' }, { status: 404 });
  }

  const quota = await getUserVaultQuota(supabase, user.id);
  return NextResponse.json({ item, quota });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const idParam = searchParams.get('id')?.trim();

  if (idParam) {
    const { error } = await supabase
      .from('knowledge_vault_items')
      .delete()
      .eq('id', idParam)
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json({ error: 'Unable to delete vault item.' }, { status: 503 });
    }

    const quota = await getUserVaultQuota(supabase, user.id);
    return NextResponse.json({ ok: true, id: idParam, deletedCount: 1, quota });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = DeleteVaultBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Provide ?id=<uuid> or a valid bulk delete payload.' },
      { status: 400 }
    );
  }

  if ('ids' in parsed.data) {
    const { data, error } = await supabase
      .from('knowledge_vault_items')
      .delete()
      .eq('user_id', user.id)
      .in('id', parsed.data.ids)
      .select('id');

    if (error) {
      return NextResponse.json({ error: 'Unable to delete selected items.' }, { status: 503 });
    }

    const quota = await getUserVaultQuota(supabase, user.id);
    return NextResponse.json({
      ok: true,
      deletedCount: data?.length ?? 0,
      quota,
    });
  }

  const pillar = parsed.data.clearUnpinnedPillar;
  const { data, error } = await supabase
    .from('knowledge_vault_items')
    .delete()
    .eq('user_id', user.id)
    .eq('is_pinned', false)
    .or(`pillar_key.eq.${pillar},source_pillar.eq.${pillar}`)
    .select('id');

  if (error) {
    return NextResponse.json({ error: 'Unable to clear unpinned pillar items.' }, { status: 503 });
  }

  const quota = await getUserVaultQuota(supabase, user.id);
  return NextResponse.json({
    ok: true,
    deletedCount: data?.length ?? 0,
    quota,
  });
}
