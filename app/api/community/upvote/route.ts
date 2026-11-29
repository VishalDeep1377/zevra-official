import { NextResponse } from 'next/server';
import { ToggleUpvoteSchema } from '@/features/community/schemas';
import { logCommunityActivityNonFatal } from '@/features/community/services/community-repository';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('dashboardApi', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = ToggleUpvoteSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid upvote payload.' }, { status: 400 });
  }

  const { target_type, target_id } = parsed.data;

  const { data: existing } = await supabase
    .from('community_upvotes')
    .select('target_id')
    .eq('user_id', user.id)
    .eq('target_type', target_type)
    .eq('target_id', target_id)
    .maybeSingle();

  let upvoted = false;

  if (existing) {
    const { error } = await supabase
      .from('community_upvotes')
      .delete()
      .eq('user_id', user.id)
      .eq('target_type', target_type)
      .eq('target_id', target_id);
    if (error) {
      return NextResponse.json({ error: 'Failed to remove upvote.' }, { status: 500 });
    }
    upvoted = false;
  } else {
    const { error } = await supabase.from('community_upvotes').insert({
      user_id: user.id,
      target_type,
      target_id,
    });
    if (error) {
      return NextResponse.json({ error: 'Failed to add upvote.' }, { status: 500 });
    }
    upvoted = true;
    await logCommunityActivityNonFatal({
      user,
      action: 'community_upvote_given',
      metadata: { targetType: target_type, targetId: target_id },
    });
  }

  const table = target_type === 'project' ? 'community_projects' : 'community_posts';
  const { data: updatedTarget } = await supabase
    .from(table)
    .select('upvotes_count')
    .eq('id', target_id)
    .maybeSingle();

  return NextResponse.json({
    upvoted,
    upvotesCount: Number(updatedTarget?.upvotes_count ?? 0),
  });
}
