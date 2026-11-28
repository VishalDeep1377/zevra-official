import { NextResponse } from 'next/server';
import { z } from 'zod';
import type { PrivacySettingsData, UploadedFileSummary } from '@/features/settings/types';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const PatchPrivacySchema = z
  .object({
    save_chat_history: z.boolean().optional(),
    allow_ai_memory: z.boolean().optional(),
  })
  .strict()
  .refine(
    (v) => v.save_chat_history !== undefined || v.allow_ai_memory !== undefined,
    { message: 'Provide at least one privacy setting to update.' }
  );

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('dashboardApi', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const [{ data: privacyRow }, { data: fileRows }, { data: profileRow }] = await Promise.all([
    supabase
      .from('user_privacy_settings')
      .select('save_chat_history, allow_ai_memory, updated_at')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('intelligence_documents')
      .select('id, file_name, mime_type, file_size_bytes, page_count, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('profiles')
      .select('username, profile_visibility')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  const settings: PrivacySettingsData = {
    save_chat_history: privacyRow?.save_chat_history ?? true,
    allow_ai_memory: privacyRow?.allow_ai_memory ?? true,
    updated_at: privacyRow?.updated_at ?? null,
  };

  const files: UploadedFileSummary[] = Array.isArray(fileRows)
    ? (fileRows as UploadedFileSummary[])
    : [];

  const totalBytes = files.reduce(
    (sum, f) => sum + (typeof f.file_size_bytes === 'number' ? f.file_size_bytes : 0),
    0
  );

  return NextResponse.json({
    settings,
    files,
    totalBytes,
    share: {
      username: profileRow?.username ?? null,
      profile_visibility: profileRow?.profile_visibility ?? 'public',
    },
  });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PatchPrivacySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid privacy settings.' },
      { status: 400 }
    );
  }

  const rl = await checkRateLimit('settingsMutation', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const { data: existing } = await supabase
    .from('user_privacy_settings')
    .select('save_chat_history, allow_ai_memory')
    .eq('user_id', user.id)
    .maybeSingle();

  const nextSave = parsed.data.save_chat_history ?? existing?.save_chat_history ?? true;
  const nextMemory = parsed.data.allow_ai_memory ?? existing?.allow_ai_memory ?? true;

  const { data: saved, error } = await supabase
    .from('user_privacy_settings')
    .upsert(
      {
        user_id: user.id,
        save_chat_history: nextSave,
        allow_ai_memory: nextMemory,
      },
      { onConflict: 'user_id' }
    )
    .select('save_chat_history, allow_ai_memory, updated_at')
    .single();

  if (error) {
    console.error('[settings/privacy] PATCH failed:', error.message);
    return NextResponse.json({ error: 'Unable to update privacy settings.' }, { status: 500 });
  }

  return NextResponse.json({ settings: saved });
}
