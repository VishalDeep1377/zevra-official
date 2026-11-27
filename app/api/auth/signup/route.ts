import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { signupSchema } from '@/lib/validations/auth';
import {
  buildRateLimitHeaders,
  checkRateLimit,
  getClientIp,
} from '@/lib/ratelimit';
import { verifyTurnstileToken } from '@/lib/security/turnstile';
import { logAuthAuditEvent } from '@/lib/security/audit';

export async function POST(request: Request) {
  const ip = getClientIp(request);

  // 1. Sliding-window rate limit (3 req / 30 min / IP)
  const rl = await checkRateLimit('authSignup', ip);
  const rlHeaders = buildRateLimitHeaders(rl);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many signup attempts from this network. Please try again later.' },
      { status: 429, headers: rlHeaders }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body.' },
      { status: 400, headers: rlHeaders }
    );
  }

  const parsed = signupSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please check your details.' },
      { status: 400, headers: rlHeaders }
    );
  }

  const { fullName, email, password, turnstileToken, website } = parsed.data;

  // 2. Honeypot check
  if (website && website.trim().length > 0) {
    return NextResponse.json(
      { ok: true, needsEmailVerification: true },
      { status: 200, headers: rlHeaders }
    );
  }

  // 3. Turnstile verification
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
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin.replace(/\/$/, '')}/auth/callback?next=/dashboard`,
      data: {
        full_name: fullName,
      },
    },
  });

  if (error) {
    console.error('[/api/auth/signup] Supabase error:', error.message);
    return NextResponse.json(
      { error: 'Unable to create account with these details. Please try again.' },
      { status: 400, headers: rlHeaders }
    );
  }

  await logAuthAuditEvent({
    userId: data.user?.id ?? null,
    eventType: 'signup_initiated',
    request,
  });

  return NextResponse.json(
    {
      ok: true,
      needsEmailVerification: !data.session,
    },
    { status: 201, headers: rlHeaders }
  );
}
