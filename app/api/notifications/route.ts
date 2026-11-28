import { NextResponse } from 'next/server';
import { NotificationsQuerySchema } from '@/features/notifications/schemas';
import type { NotificationFeedItem } from '@/features/notifications/types';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

interface CursorPayload {
  ts: string;
  id: string;
}

function encodeCursor(item: { createdAt: string; id: string }): string {
  return Buffer.from(JSON.stringify({ ts: item.createdAt, id: item.id }), 'utf8').toString('base64url');
}

function decodeCursor(raw: string | undefined): CursorPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<CursorPayload>;
    if (
      typeof parsed.ts === 'string' &&
      typeof parsed.id === 'string' &&
      !Number.isNaN(Date.parse(parsed.ts))
    ) {
      return { ts: parsed.ts, id: parsed.id };
    }
    return null;
  } catch {
    return null;
  }
}

function isBeforeCursor(item: NotificationFeedItem, cursor: CursorPayload): boolean {
  const itemMs = Date.parse(item.createdAt);
  const cursorMs = Date.parse(cursor.ts);
  if (itemMs < cursorMs) return true;
  if (itemMs > cursorMs) return false;
  return item.id < cursor.id;
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const url = new URL(request.url);
  const parsed = NotificationsQuerySchema.safeParse({
    cursor: url.searchParams.get('cursor') ?? undefined,
    limit: url.searchParams.get('limit') ?? undefined,
    unread: url.searchParams.get('unread') ?? undefined,
    category: url.searchParams.get('category') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid query parameters.' }, { status: 400 });
  }

  const rl = await checkRateLimit('notificationsRead', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const { limit, unread, category } = parsed.data;
  const cursor = decodeCursor(parsed.data.cursor);
  if (parsed.data.cursor && !cursor) {
    return NextResponse.json({ error: 'Invalid pagination cursor.' }, { status: 400 });
  }

  try {
    const [{ data: prefsRow }, { data: profileRow }] = await Promise.all([
      supabase
        .from('notification_preferences')
        .select('in_app_enabled, announcements_enabled')
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('profiles')
        .select('created_at')
        .eq('id', user.id)
        .maybeSingle(),
    ]);

    const inAppEnabled = prefsRow?.in_app_enabled ?? true;
    const announcementsEnabled = prefsRow?.announcements_enabled ?? true;
    const canSeeAnnouncements = inAppEnabled && announcementsEnabled;

    const now = new Date();
    const nowIso = now.toISOString();
    const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    const profileCreatedMs = profileRow?.created_at ? Date.parse(profileRow.created_at) : thirtyDaysAgoMs;
    const minPublishedIso = new Date(Math.max(thirtyDaysAgoMs, profileCreatedMs)).toISOString();

    const fetchWindow = limit + 1 + (cursor ? 50 : 0);

    let notifQuery = supabase
      .from('notifications')
      .select('id, category, type, title, body, link_path, severity, read_at, archived_at, created_at')
      .eq('user_id', user.id)
      .is('archived_at', null)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(fetchWindow);

    if (unread === 'true') {
      notifQuery = notifQuery.is('read_at', null);
    }
    if (category) {
      notifQuery = notifQuery.eq('category', category);
    }

    const shouldFetchAnnouncements =
      canSeeAnnouncements && (!category || category === 'announcement');

    const annPromise = shouldFetchAnnouncements
      ? supabase
          .from('product_announcements')
          .select('id, title, body, link_path, published_at')
          .gte('published_at', minPublishedIso)
          .lte('published_at', nowIso)
          .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
          .order('published_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [], error: null });

    const unreadNotifCountPromise = supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .is('read_at', null)
      .is('archived_at', null);

    const activeAnnCountPromise = canSeeAnnouncements
      ? supabase
          .from('product_announcements')
          .select('id', { count: 'exact', head: true })
          .gte('published_at', minPublishedIso)
          .lte('published_at', nowIso)
          .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
      : Promise.resolve({ count: 0, error: null });

    const [notifRes, annRes, unreadNotifCountRes, activeAnnCountRes] = await Promise.all([
      notifQuery,
      annPromise,
      unreadNotifCountPromise,
      activeAnnCountPromise,
    ]);

    if (notifRes.error) {
      console.error('[notifications/get] Query failed:', notifRes.error.code, notifRes.error.message);
      return NextResponse.json({ error: 'Unable to load notifications.' }, { status: 500 });
    }

    const feedItems: NotificationFeedItem[] = (notifRes.data ?? []).map((row) => ({
      source: 'notification',
      id: row.id,
      category: row.category as NotificationFeedItem['category'],
      type: row.type,
      title: row.title,
      body: row.body,
      linkPath: row.link_path,
      severity: row.severity as NotificationFeedItem['severity'],
      readAt: row.read_at,
      archivedAt: row.archived_at,
      createdAt: row.created_at,
    }));

    const annRows = annRes.data ?? [];
    if (annRows.length > 0) {
      const annIds = annRows.map((a) => a.id);
      const { data: readRows } = await supabase
        .from('product_announcement_reads')
        .select('announcement_id, read_at, archived_at')
        .eq('user_id', user.id)
        .in('announcement_id', annIds);

      const readMap = new Map(
        (readRows ?? []).map((r) => [r.announcement_id, r])
      );

      for (const ann of annRows) {
        const state = readMap.get(ann.id);
        if (state?.archived_at) continue;
        if (unread === 'true' && state?.read_at) continue;

        feedItems.push({
          source: 'announcement',
          id: ann.id,
          category: 'announcement',
          type: 'product_announcement',
          title: ann.title,
          body: ann.body,
          linkPath: ann.link_path,
          severity: 'info',
          readAt: state?.read_at ?? null,
          archivedAt: state?.archived_at ?? null,
          createdAt: ann.published_at,
        });
      }
    }

    feedItems.sort((a, b) => {
      const diff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      if (diff !== 0) return diff;
      return b.id.localeCompare(a.id);
    });

    const filtered = cursor
      ? feedItems.filter((item) => isBeforeCursor(item, cursor))
      : feedItems;

    const hasMore = filtered.length > limit;
    const pageItems = filtered.slice(0, limit);
    const nextCursor =
      hasMore && pageItems.length > 0 ? encodeCursor(pageItems[pageItems.length - 1]) : null;

    // Cheap unreadCount: head count on unread notifications + active announcements minus read/archived rows
    let unreadAnnCount = activeAnnCountRes.count ?? 0;
    if (canSeeAnnouncements && unreadAnnCount > 0) {
      const { count: ackedCount } = await supabase
        .from('product_announcement_reads')
        .select('announcement_id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .or('read_at.not.is.null,archived_at.not.is.null');
      unreadAnnCount = Math.max(0, unreadAnnCount - (ackedCount ?? 0));
    }

    const totalUnread = (unreadNotifCountRes.count ?? 0) + unreadAnnCount;
    const unreadCount = Math.min(99, totalUnread);

    return NextResponse.json({
      items: pageItems,
      nextCursor,
      unreadCount,
      unreadCountCapped: totalUnread > 99,
    });
  } catch (err) {
    console.error(
      '[notifications/get] Unexpected error:',
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json({ error: 'Unable to load notifications.' }, { status: 500 });
  }
}
