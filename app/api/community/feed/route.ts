import { NextResponse } from 'next/server';
import { CreateFeedItemSchema } from '@/features/community/schemas';
import {
  getAuthorById,
  loadCommunityBootstrap,
  logCommunityActivityNonFatal,
} from '@/features/community/services/community-repository';
import { checkRateLimit } from '@/lib/ratelimit';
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
  const filterType = url.searchParams.get('type') ?? 'all';
  const search = (url.searchParams.get('q') ?? '').trim().toLowerCase();

  const data = await loadCommunityBootstrap(user.id);

  let projects = data.projects;
  let posts = data.posts;

  if (search) {
    projects = projects.filter(
      (p) =>
        p.title.toLowerCase().includes(search) ||
        p.tagline.toLowerCase().includes(search) ||
        p.tech_stack.some((t) => t.toLowerCase().includes(search))
    );
    posts = posts.filter(
      (p) =>
        p.title.toLowerCase().includes(search) ||
        p.body_md.toLowerCase().includes(search) ||
        p.tags.some((t) => t.toLowerCase().includes(search))
    );
  }

  if (filterType === 'projects') {
    posts = [];
  } else if (
    filterType === 'ship_log' ||
    filterType === 'discussion' ||
    filterType === 'question'
  ) {
    projects = [];
    posts = posts.filter((p) => p.post_type === filterType);
  }

  return NextResponse.json({
    migrated: data.migrated,
    projects,
    posts,
    stats: data.stats,
  });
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
  const parsed = CreateFeedItemSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed.',
        details: parsed.error.issues.map((i) => i.message),
      },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const author = await getAuthorById(user.id);

  if (payload.kind === 'project') {
    const cleanStack = Array.from(
      new Set(payload.tech_stack.map((s) => s.trim()).filter(Boolean))
    );

    const { data: inserted, error } = await supabase
      .from('community_projects')
      .insert({
        author_id: user.id,
        title: payload.title,
        tagline: payload.tagline,
        description: payload.description,
        repo_url: payload.repo_url,
        demo_url: payload.demo_url,
        tech_stack: cleanStack,
        difficulty: payload.difficulty,
        looking_for_review: payload.looking_for_review,
      })
      .select('*')
      .single();

    if (error || !inserted) {
      return NextResponse.json(
        { error: error?.message || 'Failed to publish project showcase.' },
        { status: 500 }
      );
    }

    await logCommunityActivityNonFatal({
      user,
      action: 'community_project_shipped',
      metadata: { projectId: inserted.id, title: inserted.title },
    });

    return NextResponse.json(
      {
        kind: 'project',
        project: {
          ...inserted,
          author,
          user_has_upvoted: false,
          reviews_count: 0,
        },
      },
      { status: 201 }
    );
  }

  const cleanTags = Array.from(
    new Set(payload.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))
  );

  const { data: insertedPost, error } = await supabase
    .from('community_posts')
    .insert({
      author_id: user.id,
      project_id: payload.project_id ?? null,
      post_type: payload.post_type,
      title: payload.title,
      body_md: payload.body_md,
      tags: cleanTags,
    })
    .select('*')
    .single();

  if (error || !insertedPost) {
    return NextResponse.json(
      { error: error?.message || 'Failed to publish post.' },
      { status: 500 }
    );
  }

  await logCommunityActivityNonFatal({
    user,
    action: `community_${payload.post_type}_created`,
    metadata: { postId: insertedPost.id, title: insertedPost.title },
  });

  return NextResponse.json(
    {
      kind: 'post',
      post: {
        ...insertedPost,
        author,
        project_title: null,
        replies_count: 0,
        user_has_upvoted: false,
      },
    },
    { status: 201 }
  );
}
