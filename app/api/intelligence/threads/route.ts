import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ensureUserProfile,
  loadThreadMessages,
  normalizeWorkspaceUuid,
} from '@/features/intelligence/services/repository';
import { createClient } from '@/lib/supabase/server';

const CreateThreadSchema = z.object({
  title: z.string().trim().min(1).max(160),
  responseMode: z
    .enum(['beginner', 'professional', 'academic', 'developer', 'creative'])
    .default('developer'),
  defaultModel: z
    .enum([
      'gemini-flash',
      'gemini-flash-lite',
      'groq-gpt-oss',
      'groq-qwen',
      'openrouter-free',
    ])
    .default('gemini-flash'),
  workspaceId: z.string().optional().nullable(),
});

const PatchThreadSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(160).optional(),
  isPinned: z.boolean().optional(),
  responseMode: z
    .enum(['beginner', 'professional', 'academic', 'developer', 'creative'])
    .optional(),
  defaultModel: z
    .enum([
      'gemini-flash',
      'gemini-flash-lite',
      'groq-gpt-oss',
      'groq-qwen',
      'openrouter-free',
    ])
    .optional(),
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
  const threadId = searchParams.get('threadId');
  if (threadId) {
    const messages = await loadThreadMessages(user.id, threadId);
    return NextResponse.json({ messages });
  }

  const { data, error } = await supabase
    .from('intelligence_threads')
    .select('*')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(25);

  if (error) {
    return NextResponse.json({ threads: [], migrated: false });
  }

  return NextResponse.json({ threads: data ?? [], migrated: true });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = CreateThreadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid thread payload.' }, { status: 400 });
  }

  await ensureUserProfile(user);

  const { data, error } = await supabase
    .from('intelligence_threads')
    .insert({
      user_id: user.id,
      workspace_id: normalizeWorkspaceUuid(parsed.data.workspaceId),
      title: parsed.data.title,
      response_mode: parsed.data.responseMode,
      default_model: parsed.data.defaultModel,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: 'Threads table not migrated yet.' }, { status: 503 });
  }

  return NextResponse.json({ thread: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PatchThreadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid update payload.' }, { status: 400 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.isPinned !== undefined) updates.is_pinned = parsed.data.isPinned;
  if (parsed.data.responseMode !== undefined) updates.response_mode = parsed.data.responseMode;
  if (parsed.data.defaultModel !== undefined) updates.default_model = parsed.data.defaultModel;

  const { data, error } = await supabase
    .from('intelligence_threads')
    .update(updates)
    .eq('id', parsed.data.id)
    .eq('user_id', user.id)
    .select('*')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: 'Unable to update thread.' }, { status: 503 });
  }

  return NextResponse.json({ thread: data });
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
    return NextResponse.json({ error: 'Missing thread id.' }, { status: 400 });
  }

  const { error } = await supabase
    .from('intelligence_threads')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: 'Unable to delete thread.' }, { status: 503 });
  }

  return NextResponse.json({ ok: true, id });
}
