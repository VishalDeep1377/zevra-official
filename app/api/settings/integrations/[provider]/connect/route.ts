import { NextResponse } from 'next/server';
import { isTokenEncryptionConfigured } from '@/features/settings/oauth/crypto';
import {
  generateOAuthState,
  generatePkcePair,
  getOAuthCallbackPath,
  getOAuthCallbackUrl,
  getProviderCredentials,
  OAUTH_PROVIDERS,
  parseProviderId,
} from '@/features/settings/oauth/providers';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  _request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await context.params;
  const provider = parseProviderId(rawProvider);
  if (!provider) {
    return NextResponse.json({ error: 'Unknown provider.' }, { status: 404 });
  }

  const creds = getProviderCredentials(provider);
  if (!creds || !isTokenEncryptionConfigured()) {
    return NextResponse.json(
      { error: 'OAuth Setup Required: provider credentials or encryption key not configured.' },
      { status: 404 }
    );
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

  const cfg = OAUTH_PROVIDERS[provider];
  const state = generateOAuthState();
  const pkce = cfg.usePkce ? generatePkcePair() : null;

  const authUrl = new URL(cfg.authUrl);
  authUrl.searchParams.set('client_id', creds.clientId);
  authUrl.searchParams.set('redirect_uri', getOAuthCallbackUrl(provider));
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('state', state);

  if (cfg.id !== 'notion' && cfg.scopes.length > 0) {
    authUrl.searchParams.set('scope', cfg.scopes.join(' '));
  }

  if (pkce) {
    authUrl.searchParams.set('code_challenge', pkce.codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
  }

  if (cfg.extraAuthParams) {
    for (const [k, v] of Object.entries(cfg.extraAuthParams)) {
      authUrl.searchParams.set(k, v);
    }
  }

  const cookiePayload = JSON.stringify({
    state,
    codeVerifier: pkce?.codeVerifier ?? null,
    userId: user.id,
  });

  const response = NextResponse.redirect(authUrl.toString());
  response.cookies.set(`zevra_oauth_${provider}`, cookiePayload, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: getOAuthCallbackPath(provider),
    maxAge: 600,
  });

  return response;
}
