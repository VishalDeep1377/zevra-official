import { NextResponse } from 'next/server';
import {
  extractSessionIdFromJwt,
  logUserLoginActivity,
  summarizeUserAgent,
} from '@/features/settings/services/activity-logger';
import type { CurrentSessionSummary, LoginActivityItem } from '@/features/settings/types';
import { checkRateLimit } from '@/lib/ratelimit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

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

  const [{ data: sessionData }, { data: aalData }, { data: factorsData }] = await Promise.all([
    supabase.auth.getSession(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);

  const session = sessionData.session;
  const authMethod = (user.app_metadata?.provider as string | undefined) || 'oauth';
  const sessionId = extractSessionIdFromJwt(session?.access_token);

  // Lazy fallback: ensure the current JWT session_id has a sign_in row
  if (sessionId) {
    try {
      const admin = createAdminClient();
      const { data: existing } = await admin
        .from('user_login_activity')
        .select('id')
        .eq('user_id', user.id)
        .eq('session_id', sessionId)
        .eq('event_type', 'sign_in')
        .maybeSingle();

      if (!existing) {
        await logUserLoginActivity({
          userId: user.id,
          eventType: 'sign_in',
          authMethod,
          sessionId,
          request,
        });
      }
    } catch {
      // Non-fatal if table is unavailable
    }
  }

  let activity: LoginActivityItem[] = [];
  try {
    const { data: rows } = await supabase
      .from('user_login_activity')
      .select('id, event_type, auth_method, user_agent_summary, ip_masked, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(15);

    if (Array.isArray(rows)) {
      activity = rows as LoginActivityItem[];
    }
  } catch {
    activity = [];
  }

  const hasPasswordIdentity = Boolean(
    user.identities?.some((ident) => ident.provider === 'email')
  );

  const verifiedTotp = (factorsData?.totp ?? []).some((f) => f.status === 'verified');

  const currentSession: CurrentSessionSummary = {
    browserOs: summarizeUserAgent(request.headers.get('user-agent')),
    authMethod,
    hasPasswordIdentity,
    expiresAt: session?.expires_at ? new Date(session.expires_at * 1000).toISOString() : null,
    lastSignInAt: user.last_sign_in_at ?? null,
    mfaEnabled: verifiedTotp,
    currentAal: (aalData?.currentLevel as 'aal1' | 'aal2' | null) ?? null,
    nextAal: (aalData?.nextLevel as 'aal1' | 'aal2' | null) ?? null,
  };

  return NextResponse.json({ currentSession, activity });
}
