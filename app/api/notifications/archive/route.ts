import { NextResponse } from 'next/server';
import { FeedActionSchema } from '@/features/notifications/schemas';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = FeedActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const rl = await checkRateLimit('notificationsMutation', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const nowIso = new Date().toISOString();

  try {
    if ('all' in parsed.data) {
      await supabase
        .from('notifications')
        .update({ archived_at: nowIso })
        .eq('user_id', user.id)
        .is('archived_at', null);

      const { data: profileRow } = await supabase
        .from('profiles')
        .select('created_at')
        .eq('id', user.id)
        .maybeSingle();

      const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const profileCreatedMs = profileRow?.created_at
        ? Date.parse(profileRow.created_at)
        : thirtyDaysAgoMs;
      const minPublishedIso = new Date(Math.max(thirtyDaysAgoMs, profileCreatedMs)).toISOString();

      const { data: activeAnns } = await supabase
        .from('product_announcements')
        .select('id')
        .gte('published_at', minPublishedIso)
        .lte('published_at', nowIso)
        .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
        .limit(100);

      const annIds = (activeAnns ?? []).map((a) => a.id);
      if (annIds.length > 0) {
        for (const announcementId of annIds) {
          const { error: insErr } = await supabase
            .from('product_announcement_reads')
            .insert({ user_id: user.id, announcement_id: announcementId, archived_at: nowIso });
          if (insErr && insErr.code !== '23505') {
            console.error('[notifications/archive] Announcement insert error:', insErr.code);
          }
        }
        await supabase
          .from('product_announcement_reads')
          .update({ archived_at: nowIso })
          .eq('user_id', user.id)
          .in('announcement_id', annIds)
          .is('archived_at', null);
      }

      return NextResponse.json({ ok: true });
    }

    const notifIds = parsed.data.items
      .filter((i) => i.source === 'notification')
      .map((i) => i.id);
    const annIds = parsed.data.items
      .filter((i) => i.source === 'announcement')
      .map((i) => i.id);

    if (notifIds.length > 0) {
      await supabase
        .from('notifications')
        .update({ archived_at: nowIso })
        .eq('user_id', user.id)
        .in('id', notifIds)
        .is('archived_at', null);
    }

    if (annIds.length > 0) {
      for (const announcementId of annIds) {
        const { error: insErr } = await supabase
          .from('product_announcement_reads')
          .insert({ user_id: user.id, announcement_id: announcementId, archived_at: nowIso });
        if (insErr && insErr.code !== '23505') {
          console.error('[notifications/archive] Announcement insert error:', insErr.code);
        }
      }
      await supabase
        .from('product_announcement_reads')
        .update({ archived_at: nowIso })
        .eq('user_id', user.id)
        .in('announcement_id', annIds)
        .is('archived_at', null);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(
      '[notifications/archive] Unexpected error:',
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json({ error: 'Unable to archive notifications.' }, { status: 500 });
  }
}
