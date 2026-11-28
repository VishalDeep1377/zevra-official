import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp } from '@/lib/ratelimit';
import type { LoginActivityEventType } from '../types';

/**
 * Masks IPv4 (a.b.xxx.xxx) or IPv6 (first 2 hextets) before storing.
 */
export function maskIpAddress(rawIp: string | null | undefined): string {
  const ip = (rawIp || '').trim();
  if (!ip || ip === 'unknown') return 'unknown';

  if (ip.includes('.')) {
    const clean = ip.replace(/^::ffff:/i, '');
    const parts = clean.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.xxx.xxx`;
    }
  }

  if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]}:${parts[1]}::/32`;
    }
  }

  return 'masked';
}

/**
 * Extracts a concise "Browser on OS" label from a User-Agent header.
 */
export function summarizeUserAgent(uaRaw: string | null | undefined): string {
  const ua = uaRaw || '';
  if (!ua) return 'Unknown device';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = 'Unknown OS';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} on ${os}`;
}

/**
 * Extracts `session_id` claim from a Supabase JWT access token without verifying
 * signature (only used after `supabase.auth.getUser()` has already validated the session).
 */
export function extractSessionIdFromJwt(accessToken: string | null | undefined): string | null {
  if (!accessToken) return null;
  try {
    const parts = accessToken.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      session_id?: unknown;
    };
    return typeof payload.session_id === 'string' && payload.session_id.trim()
      ? payload.session_id.trim()
      : null;
  } catch {
    return null;
  }
}

/**
 * Inserts a login/security activity row via the admin client.
 * Treats Postgres 23505 (session_id + event_type dedupe) as non-fatal success.
 */
export async function logUserLoginActivity(params: {
  userId: string;
  eventType: LoginActivityEventType;
  authMethod?: string | null;
  sessionId?: string | null;
  request?: Request | null;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    const rawIp = params.request ? getClientIp(params.request) : null;
    const ua = params.request?.headers.get('user-agent') ?? null;

    const { error } = await admin.from('user_login_activity').insert({
      user_id: params.userId,
      session_id: params.sessionId ?? null,
      event_type: params.eventType,
      auth_method: params.authMethod ?? null,
      user_agent_summary: summarizeUserAgent(ua),
      ip_masked: maskIpAddress(rawIp),
    });

    if (error && error.code !== '23505') {
      console.error('[settings/activity] Failed to log activity:', error.code, error.message);
    }
  } catch (err) {
    console.error(
      '[settings/activity] Non-fatal activity logger error:',
      err instanceof Error ? err.message : String(err)
    );
  }
}
