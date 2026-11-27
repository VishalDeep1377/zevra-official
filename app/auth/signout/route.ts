import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logAuthAuditEvent } from '@/lib/security/audit';

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    await logAuthAuditEvent({
      userId: user.id,
      eventType: 'signout',
      request,
    });
  }

  await supabase.auth.signOut();

  const origin = new URL(request.url).origin;
  return NextResponse.redirect(`${origin}/`, { status: 303 });
}
