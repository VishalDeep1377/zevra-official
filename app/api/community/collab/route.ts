import { NextResponse } from 'next/server';
import {
  CollabMutationSchema,
  CreateCollabListingSchema,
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

export async function GET() {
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

  const data = await loadCommunityBootstrap(user.id);
  return NextResponse.json({
    listings: data.collabListings,
    requests: data.collabRequests,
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
  const parsed = CreateCollabListingSchema.safeParse(rawBody);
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
  const { data: inserted, error } = await supabase
    .from('community_collab_listings')
    .insert({
      creator_id: user.id,
      project_id: payload.project_id ?? null,
      title: payload.title,
      summary: payload.summary,
      roles_needed: payload.roles_needed,
      required_skills: payload.required_skills,
      spots_total: payload.spots_total,
      spots_filled: 1,
      status: 'open',
    })
    .select('*')
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: error?.message || 'Failed to create collaboration listing.' },
      { status: 500 }
    );
  }

  await logCommunityActivityNonFatal({
    user,
    action: 'community_collab_listing_created',
    metadata: {
      listingId: inserted.id,
      title: payload.title,
      spotsTotal: payload.spots_total,
    },
  });

  const creator = await getAuthorById(user.id);
  return NextResponse.json(
    {
      listing: {
        ...inserted,
        creator,
        project_title: null,
        applicants_count: 0,
        user_request: null,
      },
    },
    { status: 201 }
  );
}

async function handleCollabMutation(request: Request) {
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
  const parsed = CollabMutationSchema.safeParse(rawBody);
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

  // Branch 1: Listing creator accepts or declines an applicant
  if (payload.action === 'respond') {
    const { data: reqRow } = await supabase
      .from('community_collab_requests')
      .select('*')
      .eq('id', payload.request_id)
      .maybeSingle();

    if (!reqRow) {
      return NextResponse.json({ error: 'Collaboration request not found.' }, { status: 404 });
    }

    const { data: listingRow } = await supabase
      .from('community_collab_listings')
      .select('*')
      .eq('id', reqRow.listing_id)
      .maybeSingle();

    if (!listingRow) {
      return NextResponse.json({ error: 'Collaboration listing not found.' }, { status: 404 });
    }

    if (String(listingRow.creator_id) !== user.id) {
      return NextResponse.json(
        { error: 'Only the squad creator can respond to applicants.' },
        { status: 403 }
      );
    }

    if (reqRow.status === payload.decision) {
      return NextResponse.json({
        request: reqRow,
        listing: listingRow,
      });
    }

    const { data: updatedReq, error: updateReqErr } = await supabase
      .from('community_collab_requests')
      .update({ status: payload.decision })
      .eq('id', payload.request_id)
      .select('*')
      .single();

    if (updateReqErr || !updatedReq) {
      return NextResponse.json(
        { error: updateReqErr?.message || 'Failed to update application.' },
        { status: 500 }
      );
    }

    let updatedListing = listingRow;
    if (payload.decision === 'accepted' && reqRow.status !== 'accepted') {
      const nextFilled = Math.min(
        Number(listingRow.spots_total),
        Number(listingRow.spots_filled) + 1
      );
      const nextStatus =
        nextFilled >= Number(listingRow.spots_total) ? 'filled' : listingRow.status;

      const { data: lData } = await supabase
        .from('community_collab_listings')
        .update({
          spots_filled: nextFilled,
          status: nextStatus,
        })
        .eq('id', listingRow.id)
        .select('*')
        .single();

      if (lData) {
        updatedListing = lData;
      }

      void notify({
        userId: String(reqRow.applicant_id),
        type: 'community_collab_accepted',
        dedupeKey: `community_collab_accepted:${reqRow.id}`,
        data: {
          listingId: String(listingRow.id),
          listingTitle: String(listingRow.title),
          roleApplied: String(reqRow.role_applied),
        },
      });
    }

    await logCommunityActivityNonFatal({
      user,
      action: `community_collab_request_${payload.decision}`,
      metadata: {
        requestId: reqRow.id,
        listingId: listingRow.id,
        applicantId: reqRow.applicant_id,
      },
    });

    const applicant = await getAuthorById(String(reqRow.applicant_id));
    return NextResponse.json({
      request: {
        ...updatedReq,
        applicant,
        listing_title: String(listingRow.title),
      },
      listing: updatedListing,
    });
  }

  // Branch 2: Member applies to a squad listing
  const { data: listingRow } = await supabase
    .from('community_collab_listings')
    .select('*')
    .eq('id', payload.listing_id)
    .maybeSingle();

  if (!listingRow) {
    return NextResponse.json({ error: 'Squad listing not found.' }, { status: 404 });
  }

  if (listingRow.status !== 'open') {
    return NextResponse.json(
      { error: 'This squad listing is no longer accepting applications.' },
      { status: 400 }
    );
  }

  if (String(listingRow.creator_id) === user.id) {
    return NextResponse.json(
      { error: 'You cannot apply to your own squad listing.' },
      { status: 400 }
    );
  }

  const { data: insertedReq, error: insertErr } = await supabase
    .from('community_collab_requests')
    .insert({
      listing_id: payload.listing_id,
      applicant_id: user.id,
      role_applied: payload.role_applied,
      pitch_md: payload.pitch_md,
      ai_match_score: payload.ai_match_score ?? null,
      status: 'pending',
    })
    .select('*')
    .single();

  if (insertErr || !insertedReq) {
    if (insertErr?.code === '23505') {
      return NextResponse.json(
        { error: 'You have already applied to this squad listing.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: insertErr?.message || 'Failed to submit application.' },
      { status: 500 }
    );
  }

  const applicant = await getAuthorById(user.id);

  void notify({
    userId: String(listingRow.creator_id),
    type: 'community_collab_request',
    dedupeKey: `community_collab_request:${insertedReq.id}`,
    data: {
      listingId: String(listingRow.id),
      listingTitle: String(listingRow.title),
      applicantName: applicant.full_name,
      roleApplied: payload.role_applied,
    },
  });

  await logCommunityActivityNonFatal({
    user,
    action: 'community_collab_applied',
    metadata: {
      listingId: listingRow.id,
      roleApplied: payload.role_applied,
    },
  });

  return NextResponse.json(
    {
      request: {
        ...insertedReq,
        applicant,
        listing_title: String(listingRow.title),
      },
    },
    { status: 201 }
  );
}

export async function PUT(request: Request) {
  return handleCollabMutation(request);
}

export async function PATCH(request: Request) {
  return handleCollabMutation(request);
}
