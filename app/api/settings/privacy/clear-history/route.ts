import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const ClearHistorySchema = z.object({
  confirm: z.literal(true),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = ClearHistorySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Confirmation required.' }, { status: 400 });
  }

  const rl = await checkRateLimit('settingsSensitive', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const { count: messageCount } = await supabase
    .from('intelligence_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id);

  // Deleting intelligence_threads cascades to intelligence_messages via ON DELETE CASCADE
  const [threadsRes, promptsRes, artifactsRes] = await Promise.all([
    supabase
      .from('intelligence_threads')
      .delete()
      .eq('user_id', user.id)
      .select('id'),
    supabase
      .from('intelligence_prompt_history')
      .delete()
      .eq('user_id', user.id)
      .select('id'),
    supabase
      .from('intelligence_artifacts')
      .delete()
      .eq('user_id', user.id)
      .select('id'),
  ]);

  if (threadsRes.error || promptsRes.error || artifactsRes.error) {
    console.error(
      '[settings/privacy/clear-history] delete failed:',
      threadsRes.error?.message || promptsRes.error?.message || artifactsRes.error?.message
    );
    return NextResponse.json(
      { error: 'Unable to clear conversation history.' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    deletedThreads: threadsRes.data?.length ?? 0,
    deletedMessages: messageCount ?? 0,
    deletedPrompts: promptsRes.data?.length ?? 0,
    deletedArtifacts: artifactsRes.data?.length ?? 0,
  });
}
