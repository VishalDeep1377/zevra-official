import { NextResponse } from 'next/server';
import { z } from 'zod';
import { CreateCodeReviewSchema } from '@/features/community/schemas';
import {
  getAuthorById,
  loadCommunityBootstrap,
  logCommunityActivityNonFatal,
} from '@/features/community/services/community-repository';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';
import { notify } from '@/features/notifications/notify';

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
  const projectId = url.searchParams.get('projectId');
  const data = await loadCommunityBootstrap(user.id);

  let reviews = data.reviews;
  if (projectId) {
    const idCheck = z.string().uuid().safeParse(projectId);
    if (!idCheck.success) {
      return NextResponse.json({ error: 'Invalid projectId.' }, { status: 400 });
    }
    reviews = reviews.filter((r) => r.project_id === idCheck.data);
  }

  return NextResponse.json({ reviews });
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
  const parsed = CreateCodeReviewSchema.safeParse(rawBody);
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
  const { data: projectRow } = await supabase
    .from('community_projects')
    .select('id, author_id, title, repo_url')
    .eq('id', payload.project_id)
    .maybeSingle();

  if (!projectRow) {
    return NextResponse.json({ error: 'Target project not found.' }, { status: 404 });
  }

  const { data: inserted, error } = await supabase
    .from('community_code_reviews')
    .insert({
      project_id: payload.project_id,
      reviewer_id: user.id,
      architecture_score: payload.architecture_score,
      security_notes: payload.security_notes,
      performance_notes: payload.performance_notes,
      actionable_fix_md: payload.actionable_fix_md,
      status: 'completed',
    })
    .select('*')
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: error?.message || 'Failed to submit code review.' },
      { status: 500 }
    );
  }

  await logCommunityActivityNonFatal({
    user,
    action: 'community_code_review_submitted',
    metadata: {
      reviewId: inserted.id,
      projectId: payload.project_id,
      architectureScore: payload.architecture_score,
    },
  });

  const reviewer = await getAuthorById(user.id);

  if (projectRow.author_id && String(projectRow.author_id) !== user.id) {
    void notify({
      userId: String(projectRow.author_id),
      type: 'community_code_review',
      dedupeKey: `community_code_review:${inserted.id}`,
      data: {
        reviewId: String(inserted.id),
        projectId: String(projectRow.id),
        projectTitle: String(projectRow.title),
        reviewerName: reviewer.full_name,
        architectureScore: payload.architecture_score,
      },
    });
  }

  return NextResponse.json(
    {
      review: {
        ...inserted,
        reviewer,
        project: {
          id: String(projectRow.id),
          title: String(projectRow.title),
          repo_url: String(projectRow.repo_url),
        },
      },
    },
    { status: 201 }
  );
}
