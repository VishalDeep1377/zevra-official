import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  extractSessionIdFromJwt,
  logUserLoginActivity,
} from '@/features/settings/services/activity-logger';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const PasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid password.' },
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

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
    return NextResponse.json(
      {
        error: 'Two-factor verification is required to change your password.',
        code: 'AAL2_REQUIRED',
      },
      { status: 403 }
    );
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) {
    console.error('[settings/security/password] updateUser failed:', error.message);
    if (/reauth|nonce|session/i.test(error.message)) {
      return NextResponse.json(
        { error: 'Please sign in again recently before updating your password.' },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to update password. Try a stronger password.' },
      { status: 400 }
    );
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  await logUserLoginActivity({
    userId: user.id,
    eventType: 'password_changed',
    authMethod: (user.app_metadata?.provider as string | undefined) || 'email',
    sessionId: extractSessionIdFromJwt(session?.access_token),
    request,
  });

  return NextResponse.json({ ok: true });
}
