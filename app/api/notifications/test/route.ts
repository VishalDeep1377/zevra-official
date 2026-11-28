import { NextResponse } from 'next/server';
import { z } from 'zod';
import { notify } from '@/features/notifications/notify';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const TestBodySchema = z.object({}).strict().optional();

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rawBody = await request.text().catch(() => '');
  if (rawBody.trim()) {
    const parsedJson = (() => {
      try {
        return JSON.parse(rawBody);
      } catch {
        return null;
      }
    })();
    const parsed = TestBodySchema.safeParse(parsedJson);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }
  }

  const rl = await checkRateLimit('notificationsTest', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many test notifications. Please wait.' }, { status: 429 });
  }

  const result = await notify({
    userId: user.id,
    type: 'test_notification',
    data: { origin: 'settings_test' },
  });

  if (!result.delivered) {
    return NextResponse.json({
      delivered: false,
      reason:
        result.reason ||
        'Test notification was silenced by your current notification settings.',
    });
  }

  return NextResponse.json({
    delivered: true,
    notification: result.notification ?? null,
  });
}
