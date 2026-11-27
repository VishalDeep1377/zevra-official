import { createHash } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp } from '@/lib/ratelimit';

export async function logAuthAuditEvent({
  userId,
  eventType,
  request,
}: {
  userId?: string | null;
  eventType: string;
  request: Request;
}) {
  try {
    const ip = getClientIp(request);
    const salt = process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 16) || 'zevra-audit';
    const ipHash = createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
    const userAgent = (request.headers.get('user-agent') || '').slice(0, 256);

    const admin = createAdminClient();
    await admin.from('auth_audit_logs').insert({
      user_id: userId ?? null,
      event_type: eventType,
      ip_hash: ipHash,
      user_agent: userAgent,
    });
  } catch {
    // Non-blocking: audit failures must never break auth flows
  }
}
