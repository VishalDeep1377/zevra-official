import { NextResponse } from 'next/server';
import { AdminAnnouncementSchema } from '@/features/notifications/schemas';
import { checkRateLimit } from '@/lib/ratelimit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = AdminAnnouncementSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid announcement payload.' }, { status: 400 });
  }

  const rl = await checkRateLimit('adminAnnouncements', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const admin = createAdminClient();
  const { data: profile, error: roleErr } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (roleErr || profile?.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  const { data: announcement, error: insErr } = await admin
    .from('product_announcements')
    .insert({
      title: parsed.data.title,
      body: parsed.data.body,
      link_path: parsed.data.linkPath ?? null,
      expires_at: parsed.data.expiresAt ?? null,
      created_by: user.id,
    })
    .select('id, title, body, link_path, published_at, expires_at, created_at')
    .single();

  if (insErr || !announcement) {
    console.error('[admin/announcements] Insert failed:', insErr?.code, insErr?.message);
    return NextResponse.json({ error: 'Unable to publish announcement.' }, { status: 500 });
  }

  return NextResponse.json({ announcement }, { status: 201 });
}
