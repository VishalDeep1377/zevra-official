import { NextResponse } from 'next/server';
import { z } from 'zod';
import { logUserLoginActivity } from '@/features/settings/services/activity-logger';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const SessionsSchema = z.object({
  action: z.enum(['sign_out_current', 'sign_out_all']),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = SessionsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid session action.' }, { status: 400 });
  }

  const rl = await checkRateLimit('settingsSensitive', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  if (parsed.data.action === 'sign_out_all') {
    await logUserLoginActivity({
      userId: user.id,
      eventType: 'sign_out_all',
      authMethod: (user.app_metadata?.provider as string | undefined) || 'session',
      request,
    });
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) {
      console.error('[settings/security/sessions] global signOut failed:', error.message);
      return NextResponse.json({ error: 'Unable to sign out all devices.' }, { status: 500 });
    }
  } else {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) {
      console.error('[settings/security/sessions] local signOut failed:', error.message);
      return NextResponse.json({ error: 'Unable to sign out.' }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, redirectTo: '/login' });
}
