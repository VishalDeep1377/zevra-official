import { NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeWorkspaceUuid } from '@/features/intelligence/services/repository';
import { createClient } from '@/lib/supabase/server';

const PromptBodySchema = z.object({
  promptText: z.string().trim().min(2).max(1000),
  intentTag: z.string().trim().max(40).optional().nullable(),
  folderTag: z.string().trim().min(1).max(40).default('general'),
  isPinned: z.boolean().default(false),
  workspaceId: z.string().optional().nullable(),
});

const PatchPromptSchema = z.object({
  id: z.string().uuid(),
  isPinned: z.boolean().optional(),
  folderTag: z.string().trim().min(1).max(40).optional(),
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
    .from('intelligence_prompt_history')
    .select('*')
    .eq('user_id', user.id)
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) {
    return NextResponse.json({ prompts: [], migrated: false });
  }

  return NextResponse.json({ prompts: data ?? [], migrated: true });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PromptBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid prompt.' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('intelligence_prompt_history')
    .insert({
      user_id: user.id,
      workspace_id: normalizeWorkspaceUuid(parsed.data.workspaceId),
      prompt_text: parsed.data.promptText,
      intent_tag: parsed.data.intentTag ?? null,
      folder_tag: parsed.data.folderTag,
      is_pinned: parsed.data.isPinned,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: 'Prompts table not migrated yet.' }, { status: 503 });
  }

  return NextResponse.json({ prompt: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PatchPromptSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid prompt update.' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.isPinned !== undefined) updates.is_pinned = parsed.data.isPinned;
  if (parsed.data.folderTag !== undefined) updates.folder_tag = parsed.data.folderTag;

  const { data, error } = await supabase
    .from('intelligence_prompt_history')
    .update(updates)
    .eq('id', parsed.data.id)
    .eq('user_id', user.id)
    .select('*')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: 'Unable to update prompt.' }, { status: 503 });
  }

  return NextResponse.json({ prompt: data });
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
    return NextResponse.json({ error: 'Missing prompt id.' }, { status: 400 });
  }

  const { error } = await supabase
    .from('intelligence_prompt_history')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: 'Unable to delete prompt.' }, { status: 503 });
  }

  return NextResponse.json({ ok: true, id });
}
