import { NextResponse } from 'next/server';
import { z } from 'zod';
import { logUserLoginActivity } from '@/features/settings/services/activity-logger';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const MfaLogSchema = z.object({
  event: z.enum(['mfa_enrolled', 'mfa_removed']),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = MfaLogSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid MFA log event.' }, { status: 400 });
  }

  const rl = await checkRateLimit('settingsMutation', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  await logUserLoginActivity({
    userId: user.id,
    eventType: parsed.data.event,
    authMethod: 'totp',
    request,
  });

  return NextResponse.json({ ok: true });
}
