import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AcceptReplySchema, CreateReplySchema } from '@/features/community/schemas';
import {
  getAuthorById,
  getRepliesForPost,
  logCommunityActivityNonFatal,
} from '@/features/community/services/community-repository';
import { checkRateLimit } from '@/lib/ratelimit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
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

  const url = new URL(request.url);
  const postId = url.searchParams.get('postId') ?? '';
  const idCheck = z.string().uuid().safeParse(postId);
  if (!idCheck.success) {
    return NextResponse.json({ error: 'Invalid postId.' }, { status: 400 });
  }

  const replies = await getRepliesForPost(idCheck.data);
  return NextResponse.json({ replies });
}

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
  const parsed = CreateReplySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid reply payload.', details: parsed.error.issues.map((i) => i.message) },
      { status: 400 }
    );
  }

  const { post_id, body_md } = parsed.data;
  const { data: inserted, error } = await supabase
    .from('community_replies')
    .insert({
      post_id,
      author_id: user.id,
      body_md,
    })
    .select('*')
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: error?.message || 'Failed to post reply.' },
      { status: 500 }
    );
  }

  await logCommunityActivityNonFatal({
    user,
    action: 'community_reply_posted',
    metadata: { postId: post_id, replyId: inserted.id },
  });

  const author = await getAuthorById(user.id);
  return NextResponse.json({ reply: { ...inserted, author } }, { status: 201 });
}

export async function PATCH(request: Request) {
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
  const parsed = AcceptReplySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid accept-solution payload.' }, { status: 400 });
  }

  const { post_id, reply_id } = parsed.data;

  const { data: post } = await supabase
    .from('community_posts')
    .select('id, author_id, post_type')
    .eq('id', post_id)
    .maybeSingle();

  if (!post) {
    return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
  }
  if (post.author_id !== user.id) {
    return NextResponse.json(
      { error: 'Only the question author can accept a solution.' },
      { status: 403 }
    );
  }

  const { data: reply } = await supabase
    .from('community_replies')
    .select('id, post_id')
    .eq('id', reply_id)
    .eq('post_id', post_id)
    .maybeSingle();

  if (!reply) {
    return NextResponse.json({ error: 'Reply not found on this post.' }, { status: 404 });
  }

  const admin = createAdminClient();
  await admin
    .from('community_replies')
    .update({ is_accepted: false })
    .eq('post_id', post_id);

  const { error: acceptErr } = await admin
    .from('community_replies')
    .update({ is_accepted: true })
    .eq('id', reply_id);

  if (acceptErr) {
    return NextResponse.json({ error: 'Failed to accept reply.' }, { status: 500 });
  }

  await admin
    .from('community_posts')
    .update({ accepted_reply_id: reply_id })
    .eq('id', post_id);

  await logCommunityActivityNonFatal({
    user,
    action: 'community_solution_accepted',
    metadata: { postId: post_id, replyId: reply_id },
  });

  return NextResponse.json({ accepted_reply_id: reply_id });
}
