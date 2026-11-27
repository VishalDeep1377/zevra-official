import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { resendVerificationSchema } from '@/lib/validations/auth';
import {
  buildRateLimitHeaders,
  checkRateLimit,
  getClientIp,
} from '@/lib/ratelimit';

export async function POST(request: Request) {
  const ip = getClientIp(request);

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = resendVerificationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide a valid email address.' },
      { status: 400 }
    );
  }

  const { email } = parsed.data;
  const rl = await checkRateLimit('authReset', `${ip}:${email}`);
  const rlHeaders = buildRateLimitHeaders(rl);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Please wait before requesting another verification email.' },
      { status: 429, headers: rlHeaders }
    );
  }

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  const supabase = await createClient();
  await supabase.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: `${origin.replace(/\/$/, '')}/auth/callback?next=/dashboard`,
    },
  });

  return NextResponse.json(
    { ok: true, message: 'Verification email sent if account is pending.' },
    { status: 200, headers: rlHeaders }
  );
}
