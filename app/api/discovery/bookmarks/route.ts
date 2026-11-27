import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getUserDiscoveryBookmarks } from '@/features/discovery/services/catalog-repository';
import { createClient } from '@/lib/supabase/server';

const BookmarkBodySchema = z.object({
  itemSlug: z.string().trim().min(1).max(120),
});

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const bookmarks = await getUserDiscoveryBookmarks(user.id);
  return NextResponse.json({ bookmarks });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = BookmarkBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid itemSlug.' }, { status: 400 });
  }

  const { error } = await supabase
    .from('discovery_bookmarks')
    .upsert(
      { user_id: user.id, item_slug: parsed.data.itemSlug },
      { onConflict: 'user_id,item_slug' }
    );

  if (error) {
    return NextResponse.json(
      { error: 'Bookmarks table not migrated yet. Apply 003_discovery_hub.sql.' },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, itemSlug: parsed.data.itemSlug });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = BookmarkBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid itemSlug.' }, { status: 400 });
  }

  const { error } = await supabase
    .from('discovery_bookmarks')
    .delete()
    .eq('user_id', user.id)
    .eq('item_slug', parsed.data.itemSlug);

  if (error) {
    return NextResponse.json(
      { error: 'Unable to remove bookmark.' },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, itemSlug: parsed.data.itemSlug });
}
