import { NextResponse } from 'next/server';
import { NotificationIdParamSchema } from '@/features/notifications/schemas';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id: rawId } = await context.params;
  const parsed = NotificationIdParamSchema.safeParse(rawId);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid notification ID.' }, { status: 400 });
  }

  const rl = await checkRateLimit('notificationsMutation', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', parsed.data)
    .eq('user_id', user.id);

  if (error) {
    console.error('[notifications/delete] Delete failed:', error.code, error.message);
    return NextResponse.json({ error: 'Unable to delete notification.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
