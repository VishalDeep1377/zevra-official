import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sanitizeRedirectPath } from '@/lib/security/redirect-guard';
import { logAuthAuditEvent } from '@/lib/security/audit';
import {
  extractSessionIdFromJwt,
  logUserLoginActivity,
} from '@/features/settings/services/activity-logger';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error_description') || searchParams.get('error');
  const safeNext = sanitizeRedirectPath(searchParams.get('next'), '/dashboard');

  let reason = oauthError || '';

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      await logAuthAuditEvent({
        userId: data.user.id,
        eventType: 'oauth_or_email_callback_success',
        request,
      });

      try {
        const authMethod =
          (data.user.app_metadata?.provider as string | undefined) || 'oauth';
        await logUserLoginActivity({
          userId: data.user.id,
          eventType: 'sign_in',
          authMethod,
          sessionId: extractSessionIdFromJwt(data.session?.access_token),
          request,
        });
      } catch {
        // Non-fatal: login must never fail due to activity logging
      }

      const forwardedHost = request.headers.get('x-forwarded-host');
      const isLocalEnv = process.env.NODE_ENV === 'development';

      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
      if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${safeNext}`);
      }
      return NextResponse.redirect(`${origin}${safeNext}`);
    }

    if (error?.message) {
      reason = error.message;
    }
  } else if (!reason) {
    reason = 'Missing authorization code from provider.';
  }

  const errorUrl = new URL('/auth/auth-code-error', origin);
  if (reason) {
    errorUrl.searchParams.set('reason', reason.slice(0, 200));
  }
  return NextResponse.redirect(errorUrl);
}
