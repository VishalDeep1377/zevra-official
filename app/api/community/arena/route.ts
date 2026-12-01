import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublicCommunityAuthors } from '@/lib/community/member-stats';
import { ensureUserProfile } from '@/features/intelligence/services/repository';
import { logCommunityActivityNonFatal } from '@/features/community/services/community-repository';
import { ArenaMutationSchema } from '@/features/community/schemas';
import { notify } from '@/features/notifications/notify';
import type { CommunityEvent, CommunityEventSubmission } from '@/features/community/types';

const DB_TO_UI_EVENT_TYPE: Record<string, CommunityEvent['event_type']> = {
  hackathon: 'hackathon',
  innovation_challenge: 'innovation_challenge',
  club_event: 'club_event',
  challenge: 'innovation_challenge',
  event: 'club_event',
};

const UI_TO_LEGACY_EVENT_TYPE: Record<string, string> = {
  hackathon: 'hackathon',
  innovation_challenge: 'challenge',
  club_event: 'event',
};

// ── GET — List events with submission counts ───────────────────────────────

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(req.url);
    const eventType = url.searchParams.get('event_type');
    const statusFilter = url.searchParams.get('status') ?? 'active';

    // Build query
    let query = supabase
      .from('community_events')
      .select('*')
      .order('starts_at', { ascending: false })
      .limit(50);

    if (statusFilter !== 'all') {
      query = query.in('status', statusFilter === 'active' ? ['active', 'draft'] : [statusFilter]);
    }

    if (eventType && eventType !== 'all') {
      query = query.eq('event_type', eventType);
    }

    const { data: rawEvents, error } = await query;
    if (error) {
      if (error.code === '42P01') {
        return NextResponse.json({ events: [], migrated: false }, { status: 200 });
      }
      return NextResponse.json({ error: 'Failed to load events.' }, { status: 500 });
    }

    // Fetch user's own submissions for these events
    const eventIds = (rawEvents ?? []).map((e) => String(e.id));
    let userSubMap = new Map<string, Record<string, unknown>>();
    if (eventIds.length > 0) {
      const { data: subs } = await supabase
        .from('community_event_submissions')
        .select('*')
        .eq('user_id', user.id)
        .in('event_id', eventIds);
      for (const sub of subs ?? []) {
        userSubMap.set(String(sub.event_id), sub as Record<string, unknown>);
      }
    }

    // Fetch submission counts via admin
    const submissionCountByEvent = new Map<string, number>();
    if (eventIds.length > 0) {
      try {
        const admin = createAdminClient();
        const { data: subRows } = await admin
          .from('community_event_submissions')
          .select('event_id')
          .in('event_id', eventIds);
        for (const row of subRows ?? []) {
          const eid = String(row.event_id);
          submissionCountByEvent.set(eid, (submissionCountByEvent.get(eid) ?? 0) + 1);
        }
      } catch {
        // non-fatal
      }
    }

    // Fetch host profiles via SECURITY DEFINER RPC (bypasses strict auth.uid() = id RLS safely)
    const hostIds = Array.from(new Set((rawEvents ?? []).map((e) => String(e.host_id))));
    const hostMap = await getPublicCommunityAuthors(hostIds);

    const events: CommunityEvent[] = (rawEvents ?? []).map((row) => {
      const id = String(row.id);
      const hostId = String(row.host_id);
      const hostData = hostMap.get(hostId);
      const totalSubs = submissionCountByEvent.get(id) ?? 0;
      const rawSub = userSubMap.get(id);

      let userSubmission: CommunityEventSubmission | null = null;
      if (rawSub) {
        userSubmission = {
          id: String(rawSub.id),
          event_id: id,
          user_id: user.id,
          team_name: (rawSub.team_name as string | null) ?? null,
          repo_url: String(rawSub.repo_url ?? ''),
          demo_url: (rawSub.demo_url as string | null) ?? null,
          notes_md: (rawSub.notes_md as string | null) ?? null,
          status: (rawSub.status as CommunityEventSubmission['status']) ?? 'submitted',
          verified: Boolean(rawSub.verified),
          score: rawSub.score !== null && rawSub.score !== undefined ? Number(rawSub.score) : null,
          created_at: String(rawSub.created_at),
        };
      }

      return {
        id,
        host_id: hostId,
        title: String(row.title),
        event_type:
          DB_TO_UI_EVENT_TYPE[String(row.event_type ?? '')] ?? 'club_event',
        problem_brief_md: String(row.problem_brief_md ?? ''),
        tech_tags: Array.isArray(row.tech_tags) ? row.tech_tags.map(String) : [],
        starts_at: String(row.starts_at),
        ends_at: String(row.ends_at),
        badge_reward_slug: (row.badge_reward_slug as string | null) ?? null,
        status: (row.status as CommunityEvent['status']) ?? 'active',
        created_at: String(row.created_at),
        host: {
          id: hostId,
          username: hostData?.username ?? `builder-${hostId.slice(0, 6)}`,
          full_name: hostData?.full_name ?? 'ZEVRA Builder',
          avatar_url: hostData?.avatar_url ?? null,
          member_number: hostData?.member_number ?? null,
          role: (hostData?.role as CommunityEvent['host']['role']) ?? 'member',
        },
        submissions_count: totalSubs,
        participants_count: totalSubs,
        user_submission: userSubmission,
      };
    });

    return NextResponse.json({ events, migrated: true }, { status: 200 });
  } catch (err) {
    console.error('[arena GET]', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

// ── POST — Discriminated union: create_event | submit_entry ───────────────

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureUserProfile(user);

    const rawBody = await req.json().catch(() => null);
    const parsed = ArenaMutationSchema.safeParse(rawBody);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
      return NextResponse.json({ error: 'Validation failed.', details }, { status: 422 });
    }

    const body = parsed.data;

    // ── Action 1: create_event ─────────────────────────────────────────────
    if (body.action === 'create_event') {
      const baseEventPayload = {
        title: body.title,
        event_type: body.event_type,
        problem_brief_md: body.problem_brief_md,
        tech_tags: body.tech_tags,
        starts_at: body.starts_at,
        ends_at: body.ends_at,
        badge_reward_slug: body.badge_reward_slug ?? null,
      };

      let { data: eventRow, error: insertErr } = await supabase
        .from('community_events')
        .insert({
          ...baseEventPayload,
          host_id: user.id,
          status: 'active',
        })
        .select('*')
        .single();

      // Graceful fallback if migration 014 hasn't been applied yet in Supabase
      if (insertErr && (insertErr.code === 'PGRST204' || insertErr.code === '42703' || insertErr.code === '23514')) {
        const admin = createAdminClient();
        const legacyPayload = {
          ...baseEventPayload,
          event_type: UI_TO_LEGACY_EVENT_TYPE[body.event_type] ?? 'event',
        };
        const retry = await admin
          .from('community_events')
          .insert(legacyPayload)
          .select('*')
          .single();
        eventRow = retry.data;
        insertErr = retry.error;
      }

      if (insertErr || !eventRow) {
        console.error('[arena POST create_event]', insertErr);
        return NextResponse.json({ error: 'Failed to create event.' }, { status: 500 });
      }

      const normalizedEvent = {
        ...eventRow,
        event_type:
          DB_TO_UI_EVENT_TYPE[String(eventRow.event_type ?? '')] ?? body.event_type,
      };

      await logCommunityActivityNonFatal({
        user,
        action: 'create_event',
        metadata: {
          event_id: String(eventRow.id),
          event_type: body.event_type,
          title: body.title,
        },
      });

      return NextResponse.json({ event: normalizedEvent }, { status: 201 });
    }

    // ── Action 2: submit_entry ─────────────────────────────────────────────
    if (body.action === 'submit_entry') {
      // Verify event exists and is active
      const { data: eventRow, error: eventErr } = await supabase
        .from('community_events')
        .select('id, title, status, badge_reward_slug, ends_at')
        .eq('id', body.event_id)
        .maybeSingle();

      if (eventErr || !eventRow) {
        return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
      }

      // Check event hasn't ended
      const now = new Date();
      const endsAt = new Date(String(eventRow.ends_at));
      if (now > endsAt) {
        return NextResponse.json({ error: 'Event submissions are closed.' }, { status: 400 });
      }

      // Upsert submission (one per user per event)
      const baseSubmissionPayload = {
        event_id: body.event_id,
        user_id: user.id,
        team_name: body.team_name ?? null,
        repo_url: body.repo_url,
        demo_url: body.demo_url ?? null,
        notes_md: body.notes_md ?? '',
        verified: false,
      };

      let { data: subRow, error: subErr } = await supabase
        .from('community_event_submissions')
        .upsert(
          {
            ...baseSubmissionPayload,
            status: 'submitted',
          },
          { onConflict: 'event_id,user_id' }
        )
        .select('*')
        .single();

      if (subErr && (subErr.code === 'PGRST204' || subErr.code === '42703')) {
        const retry = await supabase
          .from('community_event_submissions')
          .upsert(baseSubmissionPayload, { onConflict: 'event_id,user_id' })
          .select('*')
          .single();
        subRow = retry.data;
        subErr = retry.error;
      }

      if (subErr || !subRow) {
        console.error('[arena POST submit_entry]', subErr);
        return NextResponse.json({ error: 'Failed to submit entry.' }, { status: 500 });
      }

      // Log activity
      await logCommunityActivityNonFatal({
        user,
        action: 'submit_arena_entry',
        metadata: {
          event_id: body.event_id,
          event_title: String(eventRow.title),
          submission_id: String(subRow.id),
          team_name: body.team_name ?? null,
        },
      });

      // Fire non-fatal notification
      notify({
        userId: user.id,
        type: 'community_event_submission',
        data: {
          eventId: body.event_id,
          eventTitle: String(eventRow.title),
          teamName: body.team_name ?? null,
          repoUrl: body.repo_url,
        },
        dedupeKey: `event_submission_${body.event_id}_${user.id}`,
      }).catch(() => {});

      return NextResponse.json({ submission: subRow }, { status: 201 });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    console.error('[arena POST]', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
