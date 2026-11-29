import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ensureUserProfile } from '@/features/intelligence/services/repository';
import { logCommunityActivityNonFatal } from '@/features/community/services/community-repository';
import { VerifySubmissionSchema } from '@/features/community/schemas';
import { notify } from '@/features/notifications/notify';
import { generateWithFreeTierRouter } from '@/features/intelligence/services/model-router';
import type { CommunityVerifiedBadge } from '@/features/community/types';

// ── GET — Fetch verified badges for a user ────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const targetUserId = url.searchParams.get('user_id');

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // If querying a specific user's public badges (for /u/[username]), allow anon read
    // since community_verified_badges has public RLS policy
    const lookupUserId = targetUserId ?? user?.id;
    if (!lookupUserId) {
      return NextResponse.json({ error: 'Unauthorized or missing user_id.' }, { status: 401 });
    }

    const { data: rawBadges, error } = await supabase
      .from('community_verified_badges')
      .select('*')
      .eq('user_id', lookupUserId)
      .order('minted_at', { ascending: false });

    if (error) {
      if (error.code === '42P01') {
        return NextResponse.json({ badges: [], migrated: false }, { status: 200 });
      }
      return NextResponse.json({ error: 'Failed to fetch badges.' }, { status: 500 });
    }

    // Optionally join event titles
    const eventIds = Array.from(
      new Set((rawBadges ?? []).map((b) => b.event_id as string | null).filter(Boolean))
    ) as string[];
    const eventTitleMap = new Map<string, string>();
    if (eventIds.length > 0) {
      const { data: evs } = await supabase
        .from('community_events')
        .select('id, title')
        .in('id', eventIds);
      for (const ev of evs ?? []) {
        eventTitleMap.set(String(ev.id), String(ev.title));
      }
    }

    const badges: CommunityVerifiedBadge[] = (rawBadges ?? []).map((row) => ({
      id: String(row.id),
      user_id: String(row.user_id),
      slug: String(row.slug),
      name: String(row.name),
      description: (row.description as string | null) ?? null,
      event_id: (row.event_id as string | null) ?? null,
      submission_id: (row.submission_id as string | null) ?? null,
      minted_at: String(row.minted_at ?? row.created_at),
      event_title: row.event_id ? eventTitleMap.get(String(row.event_id)) ?? null : null,
    }));

    return NextResponse.json({ badges, migrated: true }, { status: 200 });
  } catch (err) {
    console.error('[badges/verify GET]', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

// ── POST — Verify a submission and mint badge ─────────────────────────────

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
    const parsed = VerifySubmissionSchema.safeParse(rawBody);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
      return NextResponse.json({ error: 'Validation failed.', details }, { status: 422 });
    }

    const { submission_id, use_ai_rubric, score: manualScore } = parsed.data;

    // Load submission + event details
    const admin = createAdminClient();

    const { data: submission, error: subErr } = await admin
      .from('community_event_submissions')
      .select('*')
      .eq('id', submission_id)
      .maybeSingle();

    if (subErr || !submission) {
      return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
    }

    const { data: event, error: evErr } = await admin
      .from('community_events')
      .select('*')
      .eq('id', String(submission.event_id))
      .maybeSingle();

    if (evErr || !event) {
      return NextResponse.json({ error: 'Associated event not found.' }, { status: 404 });
    }

    // Authorize: host of event or admin, or the submission owner for self-verification
    const isEventHost = String(event.host_id) === user.id;
    const isAdmin = user.app_metadata?.role === 'admin';
    const isOwner = String(submission.user_id) === user.id;
    if (!isEventHost && !isAdmin && !isOwner) {
      return NextResponse.json({ error: 'Forbidden. Only event hosts or admins can verify.' }, { status: 403 });
    }

    // Determine score
    let finalScore = manualScore ?? null;

    if (use_ai_rubric && finalScore === null) {
      // AI rubric evaluation with deterministic fallback
      try {
        const aiResult = await generateWithFreeTierRouter({
          selectedModel: 'gemini-flash',
          systemInstruction: `You are a ZEVRA technical competition judge. Given a submission, score it 0-100 based on:
- Completeness: Does it address the problem brief? (25 pts)
- Technical quality: Code quality, architecture, security (25 pts)
- Innovation: Creative or novel approach (25 pts)
- Presentation: Clarity of notes/demo (25 pts)

Respond with ONLY a JSON object: {"score": <integer 0-100>, "rationale": "<one sentence>"}`,
          messages: [
            {
              role: 'user',
              content: `Event: "${String(event.title)}"
Problem brief: ${String(event.problem_brief_md ?? '').slice(0, 1000)}
Repo: ${String(submission.repo_url ?? '')}
Demo: ${String(submission.demo_url ?? 'N/A')}
Team: ${String(submission.team_name ?? 'Individual')}
Notes: ${String(submission.notes_md ?? '').slice(0, 500)}`,
            },
          ],
          allowFallback: true,
        });

        const jsonMatch = aiResult.text.match(/\{[\s\S]*"score"\s*:\s*(\d+)[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as { score?: number };
          if (typeof parsed.score === 'number' && parsed.score >= 0 && parsed.score <= 100) {
            finalScore = Math.round(parsed.score);
          }
        }
      } catch {
        // Deterministic fallback: score based on completeness signals
        const hasDemo = Boolean(submission.demo_url);
        const hasNotes = String(submission.notes_md ?? '').length > 50;
        finalScore = 60 + (hasDemo ? 20 : 0) + (hasNotes ? 10 : 0);
      }
    }

    // If still null, default pass score
    if (finalScore === null) {
      finalScore = 75;
    }

    // Update submission: mark verified
    const { error: updateErr } = await admin
      .from('community_event_submissions')
      .update({
        verified: true,
        score: finalScore,
        status: 'verified',
      })
      .eq('id', submission_id);

    if (updateErr) {
      console.error('[badges/verify POST] update submission:', updateErr);
      return NextResponse.json({ error: 'Failed to verify submission.' }, { status: 500 });
    }

    // Log activity for submission owner
    await logCommunityActivityNonFatal({
      user: { id: String(submission.user_id), app_metadata: {}, aud: '', created_at: '', user_metadata: {} } as Parameters<typeof logCommunityActivityNonFatal>[0]['user'],
      action: 'submission_verified',
      metadata: {
        submission_id,
        event_id: String(event.id),
        event_title: String(event.title),
        score: finalScore,
      },
    });

    // Mint badge (idempotent on user_id + slug)
    let mintedBadge: CommunityVerifiedBadge | null = null;
    const badgeSlug = (event.badge_reward_slug as string | null) ??
      `event-${String(event.id).slice(0, 8)}-finisher`;
    const badgeName = (event.badge_reward_slug as string | null)
      ? String(event.badge_reward_slug)
          .replace(/-/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : `${String(event.title)} Finisher`;

    const { data: existing } = await admin
      .from('community_verified_badges')
      .select('id')
      .eq('user_id', String(submission.user_id))
      .eq('slug', badgeSlug)
      .maybeSingle();

    if (!existing) {
      const { data: badgeRow, error: badgeErr } = await admin
        .from('community_verified_badges')
        .insert({
          user_id: String(submission.user_id),
          slug: badgeSlug,
          name: badgeName,
          description: `Earned by completing the "${String(event.title)}" challenge with a score of ${finalScore}/100.`,
          event_id: String(event.id),
          submission_id,
          minted_at: new Date().toISOString(),
        })
        .select('*')
        .single();

      if (!badgeErr && badgeRow) {
        mintedBadge = {
          id: String(badgeRow.id),
          user_id: String(badgeRow.user_id),
          slug: String(badgeRow.slug),
          name: String(badgeRow.name),
          description: (badgeRow.description as string | null) ?? null,
          event_id: String(event.id),
          submission_id,
          minted_at: String(badgeRow.minted_at ?? badgeRow.created_at),
          event_title: String(event.title),
        };

        // Fire badge unlocked notification (non-fatal)
        notify({
          userId: String(submission.user_id),
          type: 'community_badge_unlocked',
          data: {
            badgeSlug,
            badgeName,
            eventId: String(event.id),
            eventTitle: String(event.title),
            score: finalScore,
          },
          dedupeKey: `badge_${badgeSlug}_${String(submission.user_id)}`,
        }).catch(() => {});
      }
    }

    return NextResponse.json(
      {
        verified: true,
        score: finalScore,
        badge: mintedBadge,
        already_had_badge: Boolean(existing),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[badges/verify POST]', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
