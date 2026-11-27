import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { loginSchema } from '@/lib/validations/auth';
import {
  buildRateLimitHeaders,
  checkRateLimit,
  getClientIp,
} from '@/lib/ratelimit';
import { verifyTurnstileToken } from '@/lib/security/turnstile';
import { logAuthAuditEvent } from '@/lib/security/audit';

export async function POST(request: Request) {
  const ip = getClientIp(request);

  // 1. Check IP-level rate limit first (20 req / 15 min)
  const ipLimit = await checkRateLimit('authLoginIp', ip);
  if (!ipLimit.success) {
    return NextResponse.json(
      { error: 'Too many sign-in attempts. Please wait and try again.' },
      { status: 429, headers: buildRateLimitHeaders(ipLimit) }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid credentials format.' },
      { status: 400 }
    );
  }

  const { email, password, turnstileToken, website } = parsed.data;

  // 2. Honeypot trap
  if (website && website.trim().length > 0) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  // 3. Per-(IP + email) rate limit (5 req / 15 min)
  const idLimit = await checkRateLimit('authLoginIdentifier', `${ip}:${email}`);
  const rlHeaders = buildRateLimitHeaders(idLimit);
  if (!idLimit.success) {
    return NextResponse.json(
      { error: 'Too many failed attempts for this account. Please try again later.' },
      { status: 429, headers: rlHeaders }
    );
  }

  // 4. Turnstile anti-bot check
  const turnstile = await verifyTurnstileToken(turnstileToken, ip);
  if (!turnstile.success) {
    return NextResponse.json(
      { error: turnstile.error || 'Security verification failed.' },
      { status: 400, headers: rlHeaders }
    );
  }

  // 5. Authenticate via Supabase SSR server client
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    await logAuthAuditEvent({
      userId: null,
      eventType: 'login_failed',
      request,
    });
    return NextResponse.json(
      { error: 'Invalid email or password.' },
      { status: 401, headers: rlHeaders }
    );
  }

  await logAuthAuditEvent({
    userId: data.user.id,
    eventType: 'login_success',
    request,
  });

  return NextResponse.json(
    { ok: true, userId: data.user.id },
    { status: 200, headers: rlHeaders }
  );
}
