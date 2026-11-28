import { timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { encryptOAuthToken } from '@/features/settings/oauth/crypto';
import {
  buildBasicAuthHeader,
  fetchProviderAccountLabel,
  getBaseSiteUrl,
  getOAuthCallbackPath,
  getOAuthCallbackUrl,
  getProviderCredentials,
  OAUTH_PROVIDERS,
  parseProviderId,
} from '@/features/settings/oauth/providers';
import { checkRateLimit } from '@/lib/ratelimit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

function redirectWithStatus(params: { connected?: string; error?: string }): NextResponse {
  const url = new URL('/dashboard/settings', getBaseSiteUrl());
  url.searchParams.set('tab', 'integrations');
  if (params.connected) url.searchParams.set('connected', params.connected);
  if (params.error) url.searchParams.set('error', params.error);
  return NextResponse.redirect(url.toString());
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await context.params;
  const provider = parseProviderId(rawProvider);
  if (!provider) {
    return NextResponse.json({ error: 'Unknown provider.' }, { status: 404 });
  }

  const creds = getProviderCredentials(provider);
  if (!creds) {
    return NextResponse.json({ error: 'Provider OAuth is not configured.' }, { status: 404 });
  }

  const cookieStore = await cookies();
  const cookieName = `zevra_oauth_${provider}`;
  const rawCookie = cookieStore.get(cookieName)?.value;

  const clearStateCookie = (res: NextResponse) => {
    res.cookies.set(cookieName, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: getOAuthCallbackPath(provider),
      maxAge: 0,
    });
    return res;
  };

  const { searchParams } = new URL(request.url);
  const providerError = searchParams.get('error');
  if (providerError) {
    const code = providerError === 'access_denied' ? 'access_denied' : 'provider_error';
    return clearStateCookie(redirectWithStatus({ error: code }));
  }

  const code = searchParams.get('code')?.trim() || '';
  const state = searchParams.get('state')?.trim() || '';

  if (!code || !state || !rawCookie) {
    return clearStateCookie(redirectWithStatus({ error: 'invalid_state' }));
  }

  let parsedCookie: { state?: string; codeVerifier?: string | null; userId?: string };
  try {
    parsedCookie = JSON.parse(rawCookie) as typeof parsedCookie;
  } catch {
    return clearStateCookie(redirectWithStatus({ error: 'invalid_state' }));
  }

  if (!parsedCookie.state || !parsedCookie.userId || !safeEqual(state, parsedCookie.state)) {
    return clearStateCookie(redirectWithStatus({ error: 'invalid_state' }));
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.id !== parsedCookie.userId) {
    return clearStateCookie(redirectWithStatus({ error: 'session_mismatch' }));
  }

  const rl = await checkRateLimit('settingsMutation', user.id);
  if (!rl.success) {
    return clearStateCookie(redirectWithStatus({ error: 'rate_limited' }));
  }

  const cfg = OAUTH_PROVIDERS[provider];

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    let bodyStr = '';

    if (cfg.clientAuth === 'basic') {
      headers.Authorization = buildBasicAuthHeader(creds.clientId, creds.clientSecret);
    }

    if (provider === 'notion') {
      headers['Content-Type'] = 'application/json';
      bodyStr = JSON.stringify({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getOAuthCallbackUrl(provider),
      });
    } else {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      const form = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getOAuthCallbackUrl(provider),
      });
      if (cfg.clientAuth === 'body') {
        form.set('client_id', creds.clientId);
        form.set('client_secret', creds.clientSecret);
      }
      if (cfg.usePkce && parsedCookie.codeVerifier) {
        form.set('code_verifier', parsedCookie.codeVerifier);
      }
      bodyStr = form.toString();
    }

    const tokenRes = await fetch(cfg.tokenUrl, {
      method: 'POST',
      headers,
      body: bodyStr,
    });

    if (!tokenRes.ok) {
      console.error(`[oauth/${provider}/callback] token exchange HTTP ${tokenRes.status}`);
      return clearStateCookie(redirectWithStatus({ error: 'token_exchange_failed' }));
    }

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      error?: string;
    };

    if (!tokenJson.access_token || tokenJson.error) {
      console.error(`[oauth/${provider}/callback] token payload error`);
      return clearStateCookie(redirectWithStatus({ error: 'token_exchange_failed' }));
    }

    const accountLabel = await fetchProviderAccountLabel(provider, tokenJson.access_token).catch(
      () => cfg.name
    );

    const encryptedAccess = encryptOAuthToken(tokenJson.access_token);
    const encryptedRefresh = tokenJson.refresh_token
      ? encryptOAuthToken(tokenJson.refresh_token)
      : null;

    const expiresAt =
      typeof tokenJson.expires_in === 'number' && tokenJson.expires_in > 0
        ? new Date(Date.now() + tokenJson.expires_in * 1000).toISOString()
        : null;

    const grantedScopes = tokenJson.scope
      ? tokenJson.scope.split(/[\s,]+/).filter(Boolean)
      : cfg.scopes;

    const admin = createAdminClient();
    const { error: upsertErr } = await admin.from('user_connected_apps').upsert(
      {
        user_id: user.id,
        provider,
        status: 'connected',
        provider_account_label: accountLabel,
        scopes: grantedScopes,
        access_token_encrypted: encryptedAccess,
        refresh_token_encrypted: encryptedRefresh,
        token_expires_at: expiresAt,
        last_synced_at: new Date().toISOString(),
        connected_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,provider' }
    );

    if (upsertErr) {
      console.error(`[oauth/${provider}/callback] DB upsert failed:`, upsertErr.message);
      return clearStateCookie(redirectWithStatus({ error: 'server_error' }));
    }

    return clearStateCookie(redirectWithStatus({ connected: provider }));
  } catch (err) {
    console.error(
      `[oauth/${provider}/callback] Unexpected error:`,
      err instanceof Error ? err.message : String(err)
    );
    return clearStateCookie(redirectWithStatus({ error: 'server_error' }));
  }
}
