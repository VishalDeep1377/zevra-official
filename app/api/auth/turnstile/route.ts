import { NextRequest, NextResponse } from 'next/server';
import { verifyTurnstileToken } from '@/lib/security/turnstile';
import { getClientIp } from '@/lib/ratelimit';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { token?: unknown };
    const token = typeof body.token === 'string' ? body.token : '';
    const ip = getClientIp(request);

    const result = await verifyTurnstileToken(token, ip);
    if (!result.success) {
      return NextResponse.json(
        { ok: false, error: result.error || 'Security verification failed.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Unable to verify security check.' },
      { status: 500 }
    );
  }
}
