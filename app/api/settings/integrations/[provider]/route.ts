import { NextResponse } from 'next/server';
import { decryptOAuthToken } from '@/features/settings/oauth/crypto';
import {
  isProviderConfigured,
  OAUTH_PROVIDERS,
  parseProviderId,
  revokeProviderTokenBestEffort,
} from '@/features/settings/oauth/providers';
import { checkRateLimit } from '@/lib/ratelimit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await context.params;
  const provider = parseProviderId(rawProvider);
  if (!provider) {
    return NextResponse.json({ error: 'Unknown provider.' }, { status: 404 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('settingsMutation', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const admin = createAdminClient();
  const { data: row } = await admin
    .from('user_connected_apps')
    .select('id, access_token_encrypted, refresh_token_encrypted')
    .eq('user_id', user.id)
    .eq('provider', provider)
    .maybeSingle();

  if (row) {
    try {
      const accessToken = row.access_token_encrypted
        ? decryptOAuthToken(row.access_token_encrypted)
        : null;
      const refreshToken = row.refresh_token_encrypted
        ? decryptOAuthToken(row.refresh_token_encrypted)
        : null;
      await revokeProviderTokenBestEffort(provider, accessToken, refreshToken);
    } catch {
      // Best-effort revoke
    }
  }

  const { error: delErr } = await supabase
    .from('user_connected_apps')
    .delete()
    .eq('user_id', user.id)
    .eq('provider', provider);

  if (delErr) {
    console.error(`[oauth/${provider}/delete] Delete failed:`, delErr.message);
    return NextResponse.json({ error: 'Unable to disconnect app.' }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    requiresManualRevoke: !OAUTH_PROVIDERS[provider].supportsRevoke || !isProviderConfigured(provider),
  });
}
