import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { forgotPasswordSchema } from '@/lib/validations/auth';
import {
  buildRateLimitHeaders,
  checkRateLimit,
  getClientIp,
} from '@/lib/ratelimit';
import { verifyTurnstileToken } from '@/lib/security/turnstile';
import { logAuthAuditEvent } from '@/lib/security/audit';

export async function POST(request: Request) {
  const ip = getClientIp(request);

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = forgotPasswordSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Enter a valid email address.' },
      { status: 400 }
    );
  }

  const { email, turnstileToken, website } = parsed.data;

  // Rate limit: 3 req / 30 min per (IP + email)
  const rl = await checkRateLimit('authReset', `${ip}:${email}`);
  const rlHeaders = buildRateLimitHeaders(rl);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many password reset requests. Please wait before trying again.' },
      { status: 429, headers: rlHeaders }
    );
  }

  if (website && website.trim().length > 0) {
    return NextResponse.json(
      { ok: true, message: 'If an account exists for this email, a reset link has been sent.' },
      { status: 200, headers: rlHeaders }
    );
  }

  const turnstile = await verifyTurnstileToken(turnstileToken, ip);
  if (!turnstile.success) {
    return NextResponse.json(
      { error: turnstile.error || 'Security verification failed.' },
      { status: 400, headers: rlHeaders }
    );
  }

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin.replace(/\/$/, '')}/auth/callback?next=/reset-password`,
  });

  await logAuthAuditEvent({
    userId: null,
    eventType: 'password_reset_requested',
    request,
  });

  // Always return generic success to prevent account enumeration
  return NextResponse.json(
    {
      ok: true,
      message: 'If an account exists for this email, a recovery link has been sent.',
    },
    { status: 200, headers: rlHeaders }
  );
}
