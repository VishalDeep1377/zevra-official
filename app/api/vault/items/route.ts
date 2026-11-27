import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveWorkspaceId } from '@/features/discovery/services/catalog-repository';
import { getUserVaultItems } from '@/features/vault/services/vault-repository';
import type { PillarKey } from '@/lib/pillars/registry';
import { createClient } from '@/lib/supabase/server';

const PILLAR_KEYS = [
  'discovery',
  'intelligence',
  'learning',
  'development',
  'creativity',
  'research',
  'automation',
  'community',
] as const;

const SaveVaultItemSchema = z.object({
  sourcePillar: z.enum(PILLAR_KEYS),
  itemKind: z.enum(['discovery_search', 'prompt', 'research_note', 'portfolio_item']),
  title: z.string().trim().min(2).max(240),
  summary: z.string().trim().min(2).max(600),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  payload: z.record(z.string(), z.unknown()),
});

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
  const pillar = PILLAR_KEYS.includes(pillarParam as PillarKey)
    ? (pillarParam as PillarKey)
    : undefined;

  const result = await getUserVaultItems(user.id, pillar);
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

  const parsed = SaveVaultItemSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid vault item payload.' },
      { status: 400 }
    );
  }

  const workspaceId = await getActiveWorkspaceId(user.id);

  const { data, error } = await supabase
    .from('knowledge_vault_items')
    .insert({
      user_id: user.id,
      workspace_id: workspaceId,
      source_pillar: parsed.data.sourcePillar,
      item_kind: parsed.data.itemKind,
      title: parsed.data.title,
      summary: parsed.data.summary,
      tags: parsed.data.tags,
      payload: parsed.data.payload,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json(
      {
        error: 'Knowledge Vault table not migrated yet. Apply 004_knowledge_vault.sql.',
      },
      { status: 503 }
    );
  }

  if (workspaceId) {
    try {
      await supabase.from('pillar_activity_logs').insert({
        user_id: user.id,
        workspace_id: workspaceId,
        pillar_key: parsed.data.sourcePillar,
        action: 'saved_discovery_to_vault',
        metadata: {
          vaultItemId: data.id,
          title: parsed.data.title.slice(0, 140),
        },
      });
    } catch {
      // Non-fatal activity log error
    }
  }

  return NextResponse.json({ item: data }, { status: 201 });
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
  const id = searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Missing item id.' }, { status: 400 });
  }

  const { error } = await supabase
    .from('knowledge_vault_items')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: 'Unable to delete vault item.' }, { status: 503 });
  }

  return NextResponse.json({ ok: true, id });
}
