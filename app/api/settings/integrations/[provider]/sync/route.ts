import { NextResponse } from 'next/server';
import { decryptOAuthToken, encryptOAuthToken } from '@/features/settings/oauth/crypto';
import {
  fetchProviderAccountLabel,
  isProviderConfigured,
  parseProviderId,
  refreshProviderAccessToken,
} from '@/features/settings/oauth/providers';
import { checkRateLimit } from '@/lib/ratelimit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const REFRESH_BUFFER_MS = 5 * 60 * 1000;

export async function POST(
  _request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await context.params;
  const provider = parseProviderId(rawProvider);
  if (!provider || !isProviderConfigured(provider)) {
    return NextResponse.json({ error: 'Provider not found or not configured.' }, { status: 404 });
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
  const { data: row, error: fetchErr } = await admin
    .from('user_connected_apps')
    .select('id, access_token_encrypted, refresh_token_encrypted, token_expires_at')
    .eq('user_id', user.id)
    .eq('provider', provider)
    .maybeSingle();

  if (fetchErr || !row) {
    return NextResponse.json({ error: 'Integration is not connected.' }, { status: 404 });
  }

  try {
    let accessToken = row.access_token_encrypted
      ? decryptOAuthToken(row.access_token_encrypted)
      : '';
    const refreshToken = row.refresh_token_encrypted
      ? decryptOAuthToken(row.refresh_token_encrypted)
      : null;

    const expiresMs = row.token_expires_at ? Date.parse(row.token_expires_at) : null;
    const needsRefresh =
      expiresMs !== null && Date.now() >= expiresMs - REFRESH_BUFFER_MS;

    if (needsRefresh && refreshToken) {
      try {
        const refreshed = await refreshProviderAccessToken(provider, refreshToken);
        const newEncryptedAccess = encryptOAuthToken(refreshed.accessToken);
        // Canva refresh tokens are single-use: persist NEW refresh token atomically before using access token
        const newEncryptedRefresh = refreshed.refreshToken
          ? encryptOAuthToken(refreshed.refreshToken)
          : row.refresh_token_encrypted;

        const { error: persistErr } = await admin
          .from('user_connected_apps')
          .update({
            access_token_encrypted: newEncryptedAccess,
            refresh_token_encrypted: newEncryptedRefresh,
            token_expires_at: refreshed.expiresAt,
            status: 'connected',
          })
          .eq('id', row.id);

        if (persistErr) {
          throw new Error('Failed to persist refreshed token.');
        }
        accessToken = refreshed.accessToken;
      } catch (refreshErr) {
        console.error(
          `[oauth/${provider}/sync] Refresh failed:`,
          refreshErr instanceof Error ? refreshErr.message : String(refreshErr)
        );
        await admin
          .from('user_connected_apps')
          .update({ status: 'expired' })
          .eq('id', row.id);
        return NextResponse.json(
          { error: 'Connection expired. Please reconnect this app.' },
          { status: 401 }
        );
      }
    }

    if (!accessToken) {
      await admin.from('user_connected_apps').update({ status: 'expired' }).eq('id', row.id);
      return NextResponse.json({ error: 'Connection expired. Please reconnect.' }, { status: 401 });
    }

    const accountLabel = await fetchProviderAccountLabel(provider, accessToken);
    const nowIso = new Date().toISOString();

    await admin
      .from('user_connected_apps')
      .update({
        status: 'connected',
        provider_account_label: accountLabel,
        last_synced_at: nowIso,
      })
      .eq('id', row.id);

    return NextResponse.json({
      status: 'connected',
      lastSyncedAt: nowIso,
      providerAccountLabel: accountLabel,
    });
  } catch (err) {
    console.error(
      `[oauth/${provider}/sync] Verification failed:`,
      err instanceof Error ? err.message : String(err)
    );
    await admin.from('user_connected_apps').update({ status: 'expired' }).eq('id', row.id);
    return NextResponse.json(
      { error: 'Unable to verify connection. Please reconnect this app.' },
      { status: 401 }
    );
  }
}
