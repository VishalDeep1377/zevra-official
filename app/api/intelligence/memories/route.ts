import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ensureUserProfile,
  normalizeWorkspaceUuid,
} from '@/features/intelligence/services/repository';
import { createClient } from '@/lib/supabase/server';

const CreateMemorySchema = z.object({
  factText: z.string().trim().min(3).max(300),
  category: z.string().trim().min(1).max(40).default('general'),
  workspaceId: z.string().optional().nullable(),
});

const PatchMemorySchema = z.object({
  id: z.string().uuid(),
  factText: z.string().trim().min(3).max(300).optional(),
  isEnabled: z.boolean().optional(),
});

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { data, error } = await supabase
    .from('intelligence_memories')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) {
    return NextResponse.json({ memories: [], migrated: false });
  }

  return NextResponse.json({ memories: data ?? [], migrated: true });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = CreateMemorySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid memory fact.' }, { status: 400 });
  }

  await ensureUserProfile(user);

  const { data, error } = await supabase
    .from('intelligence_memories')
    .insert({
      user_id: user.id,
      workspace_id: normalizeWorkspaceUuid(parsed.data.workspaceId),
      fact_text: parsed.data.factText,
      category: parsed.data.category,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: 'Memories table not migrated yet.' }, { status: 503 });
  }

  return NextResponse.json({ memory: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PatchMemorySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid memory update.' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.factText !== undefined) updates.fact_text = parsed.data.factText;
  if (parsed.data.isEnabled !== undefined) updates.is_enabled = parsed.data.isEnabled;

  const { data, error } = await supabase
    .from('intelligence_memories')
    .update(updates)
    .eq('id', parsed.data.id)
    .eq('user_id', user.id)
    .select('*')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: 'Unable to update memory.' }, { status: 503 });
  }

  return NextResponse.json({ memory: data });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing memory id.' }, { status: 400 });
  }

  const { error } = await supabase
    .from('intelligence_memories')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: 'Unable to delete memory.' }, { status: 503 });
  }

  return NextResponse.json({ ok: true, id });
}
