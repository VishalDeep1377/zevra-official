import { NextResponse } from 'next/server';
import {
  MentorPostSchema,
  RespondMentorshipRequestSchema,
} from '@/features/community/schemas';
import {
  getAuthorById,
  loadCommunityBootstrap,
  logCommunityActivityNonFatal,
} from '@/features/community/services/community-repository';
import { notify } from '@/features/notifications/notify';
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
  const domain = url.searchParams.get('domain')?.trim().toLowerCase();

  const data = await loadCommunityBootstrap(user.id);
  let mentors = data.mentors;
  if (domain && domain !== 'all') {
    mentors = mentors.filter((m) =>
      m.domains.some((d) => d.toLowerCase().includes(domain))
    );
  }

  return NextResponse.json({
    mentors: mentors.map((m) => ({
      ...m,
      open_slots: Math.max(0, m.max_mentees - m.active_mentees),
    })),
    requests: data.mentorshipRequests,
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
  const parsed = MentorPostSchema.safeParse(rawBody);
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

  // Branch 1: Register or update current user as a Mentor
  if (payload.kind === 'mentor_profile') {
    const { data: upserted, error } = await supabase
      .from('community_mentors')
      .upsert(
        {
          user_id: user.id,
          domains: payload.domains,
          bio_md: payload.bio_md,
          max_mentees: payload.max_mentees,
          is_available: payload.is_available,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();

    if (error || !upserted) {
      return NextResponse.json(
        { error: error?.message || 'Failed to save mentor profile.' },
        { status: 500 }
      );
    }

    await logCommunityActivityNonFatal({
      user,
      action: 'community_mentor_profile_saved',
      metadata: {
        domains: payload.domains,
        maxMentees: payload.max_mentees,
        isAvailable: payload.is_available,
      },
    });

    const profile = await getAuthorById(user.id);
    return NextResponse.json({
      mentor: {
        ...upserted,
        profile,
      },
    });
  }

  // Branch 2: Submit a structured 1:1 mentorship request
  if (payload.mentor_id === user.id) {
    return NextResponse.json(
      { error: 'You cannot request mentorship from yourself.' },
      { status: 400 }
    );
  }

  const { data: mentorRow } = await supabase
    .from('community_mentors')
    .select('*')
    .eq('user_id', payload.mentor_id)
    .maybeSingle();

  if (!mentorRow) {
    return NextResponse.json({ error: 'Mentor not found.' }, { status: 404 });
  }

  if (!mentorRow.is_available || Number(mentorRow.active_mentees) >= Number(mentorRow.max_mentees)) {
    return NextResponse.json(
      { error: 'This mentor currently has no open mentee slots.' },
      { status: 400 }
    );
  }

  const { data: inserted, error } = await supabase
    .from('community_mentorship_requests')
    .insert({
      mentor_id: payload.mentor_id,
      mentee_id: user.id,
      topic: payload.topic,
      goal_md: payload.goal_md,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: error?.message || 'Failed to submit mentorship request.' },
      { status: 500 }
    );
  }

  const [mentee, mentor] = await Promise.all([
    getAuthorById(user.id),
    getAuthorById(payload.mentor_id),
  ]);

  void notify({
    userId: payload.mentor_id,
    type: 'community_mentor_request',
    dedupeKey: `community_mentor_request:${inserted.id}`,
    data: {
      requestId: String(inserted.id),
      menteeName: mentee.full_name,
      topic: payload.topic,
    },
  });

  await logCommunityActivityNonFatal({
    user,
    action: 'community_mentorship_requested',
    metadata: {
      requestId: inserted.id,
      mentorId: payload.mentor_id,
      topic: payload.topic,
    },
  });

  return NextResponse.json(
    {
      request: {
        ...inserted,
        mentor,
        mentee,
      },
    },
    { status: 201 }
  );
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
  const parsed = RespondMentorshipRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed.',
        details: parsed.error.issues.map((i) => i.message),
      },
      { status: 400 }
    );
  }

  const { request_id, status } = parsed.data;
  const { data: reqRow } = await supabase
    .from('community_mentorship_requests')
    .select('*')
    .eq('id', request_id)
    .maybeSingle();

  if (!reqRow) {
    return NextResponse.json({ error: 'Mentorship request not found.' }, { status: 404 });
  }

  if (String(reqRow.mentor_id) !== user.id) {
    return NextResponse.json(
      { error: 'Only the assigned mentor can update this request.' },
      { status: 403 }
    );
  }

  if (reqRow.status === status) {
    return NextResponse.json({ request: reqRow });
  }

  const { data: updatedReq, error } = await supabase
    .from('community_mentorship_requests')
    .update({ status })
    .eq('id', request_id)
    .select('*')
    .single();

  if (error || !updatedReq) {
    return NextResponse.json(
      { error: error?.message || 'Failed to update mentorship request.' },
      { status: 500 }
    );
  }

  const { data: mentorRow } = await supabase
    .from('community_mentors')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  let updatedMentor = mentorRow;
  if (mentorRow) {
    let nextActive = Number(mentorRow.active_mentees ?? 0);
    if (status === 'accepted' && reqRow.status !== 'accepted') {
      nextActive = Math.min(Number(mentorRow.max_mentees), nextActive + 1);
    } else if (status === 'completed' && reqRow.status === 'accepted') {
      nextActive = Math.max(0, nextActive - 1);
    }

    if (nextActive !== Number(mentorRow.active_mentees)) {
      const { data: mData } = await supabase
        .from('community_mentors')
        .update({ active_mentees: nextActive })
        .eq('user_id', user.id)
        .select('*')
        .single();
      if (mData) updatedMentor = mData;
    }
  }

  if (status === 'accepted') {
    const mentorAuthor = await getAuthorById(user.id);
    void notify({
      userId: String(reqRow.mentee_id),
      type: 'community_mentor_request',
      dedupeKey: `community_mentor_accepted:${reqRow.id}`,
      data: {
        requestId: String(reqRow.id),
        menteeName: mentorAuthor.full_name,
        topic: `Accepted: ${String(reqRow.topic)}`,
      },
    });
  }

  await logCommunityActivityNonFatal({
    user,
    action: `community_mentorship_${status}`,
    metadata: {
      requestId: reqRow.id,
      menteeId: reqRow.mentee_id,
    },
  });

  const [mentor, mentee] = await Promise.all([
    getAuthorById(String(reqRow.mentor_id)),
    getAuthorById(String(reqRow.mentee_id)),
  ]);

  return NextResponse.json({
    request: {
      ...updatedReq,
      mentor,
      mentee,
    },
    mentor: updatedMentor,
  });
}
