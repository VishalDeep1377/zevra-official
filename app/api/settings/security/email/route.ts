import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  extractSessionIdFromJwt,
  logUserLoginActivity,
} from '@/features/settings/services/activity-logger';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const EmailSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(160),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = EmailSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid email address.' },
      { status: 400 }
    );
  }

  const rl = await checkRateLimit('settingsSensitive', user.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait before trying again.' },
      { status: 429 }
    );
  }

  const nextEmail = parsed.data.email.toLowerCase();
  if (nextEmail === (user.email || '').toLowerCase()) {
    return NextResponse.json(
      { error: 'New email must be different from your current email.' },
      { status: 400 }
    );
  }

  const { error } = await supabase.auth.updateUser({ email: nextEmail });
  if (error) {
    console.error('[settings/security/email] updateUser failed:', error.message);
    return NextResponse.json(
      { error: 'Unable to request email change right now.' },
      { status: 400 }
    );
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  await logUserLoginActivity({
    userId: user.id,
    eventType: 'email_change_requested',
    authMethod: (user.app_metadata?.provider as string | undefined) || 'email',
    sessionId: extractSessionIdFromJwt(session?.access_token),
    request,
  });

  return NextResponse.json({ ok: true, pendingEmail: nextEmail });
}
