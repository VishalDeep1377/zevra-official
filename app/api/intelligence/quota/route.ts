import { NextResponse } from 'next/server';
import { getUserQuota } from '@/lib/quota/user-token-quota';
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

  const quota = await getUserQuota(user);
  return NextResponse.json({ quota });
}
