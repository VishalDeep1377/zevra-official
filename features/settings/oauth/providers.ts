import { createHash, randomBytes } from 'node:crypto';
import type { OAuthProviderId } from '../types';
import { isTokenEncryptionConfigured } from './crypto';

export interface OAuthProviderConfig {
  id: OAuthProviderId;
  name: string;
  description: string;
  authUrl: string;
  tokenUrl: string;
  scopes: string[];
  scopeLabels: string[];
  usePkce: boolean;
  clientAuth: 'body' | 'basic';
  supportsRevoke: boolean;
  extraAuthParams?: Record<string, string>;
  envClientId: string;
  envClientSecret: string;
}

export const OAUTH_PROVIDERS: Record<OAuthProviderId, OAuthProviderConfig> = {
  github: {
    id: 'github',
    name: 'GitHub',
    description: 'Repositories, code context, and developer workflows',
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scopes: ['read:user'],
    scopeLabels: ['Read profile handle'],
    usePkce: true,
    clientAuth: 'body',
    supportsRevoke: true,
    envClientId: 'GITHUB_OAUTH_CLIENT_ID',
    envClientSecret: 'GITHUB_OAUTH_CLIENT_SECRET',
  },
  google_drive: {
    id: 'google_drive',
    name: 'Google Drive',
    description: 'Files, documents, and research exports',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: ['https://www.googleapis.com/auth/drive.file'],
    scopeLabels: ['Access ZEVRA-opened files only'],
    usePkce: true,
    clientAuth: 'body',
    supportsRevoke: true,
    extraAuthParams: {
      access_type: 'offline',
      prompt: 'consent',
    },
    envClientId: 'GOOGLE_DRIVE_OAUTH_CLIENT_ID',
    envClientSecret: 'GOOGLE_DRIVE_OAUTH_CLIENT_SECRET',
  },
  notion: {
    id: 'notion',
    name: 'Notion',
    description: 'Notes, docs, and knowledge workspace sync',
    authUrl: 'https://api.notion.com/v1/oauth/authorize',
    tokenUrl: 'https://api.notion.com/v1/oauth/token',
    scopes: ['workspace_content'],
    scopeLabels: ['Workspace pages & databases you select'],
    usePkce: false,
    clientAuth: 'basic',
    supportsRevoke: false,
    extraAuthParams: {
      owner: 'user',
    },
    envClientId: 'NOTION_OAUTH_CLIENT_ID',
    envClientSecret: 'NOTION_OAUTH_CLIENT_SECRET',
  },
  canva: {
    id: 'canva',
    name: 'Canva',
    description: 'Design metadata and creative studio workflows',
    authUrl: 'https://www.canva.com/api/oauth/authorize',
    tokenUrl: 'https://api.canva.com/rest/v1/oauth/token',
    scopes: ['design:meta:read', 'profile:read'],
    scopeLabels: ['Read Canva profile & design metadata'],
    usePkce: true,
    clientAuth: 'basic',
    supportsRevoke: true,
    envClientId: 'CANVA_OAUTH_CLIENT_ID',
    envClientSecret: 'CANVA_OAUTH_CLIENT_SECRET',
  },
};

export const OAUTH_PROVIDER_LIST: OAuthProviderConfig[] = [
  OAUTH_PROVIDERS.github,
  OAUTH_PROVIDERS.google_drive,
  OAUTH_PROVIDERS.notion,
  OAUTH_PROVIDERS.canva,
];

export function parseProviderId(raw: string): OAuthProviderId | null {
  if (raw === 'github' || raw === 'google_drive' || raw === 'notion' || raw === 'canva') {
    return raw;
  }
  return null;
}

export function getBaseSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
}

export function getOAuthCallbackPath(provider: OAuthProviderId): string {
  return `/api/settings/integrations/${provider}/callback`;
}

export function getOAuthCallbackUrl(provider: OAuthProviderId): string {
  return `${getBaseSiteUrl()}${getOAuthCallbackPath(provider)}`;
}

export function getProviderCredentials(
  provider: OAuthProviderId
): { clientId: string; clientSecret: string } | null {
  const cfg = OAUTH_PROVIDERS[provider];
  const clientId = process.env[cfg.envClientId]?.trim() || '';
  const clientSecret = process.env[cfg.envClientSecret]?.trim() || '';
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function isProviderConfigured(provider: OAuthProviderId): boolean {
  return getProviderCredentials(provider) !== null && isTokenEncryptionConfigured();
}

export function generateOAuthState(): string {
  return randomBytes(24).toString('hex');
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function buildBasicAuthHeader(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`;
}

export async function fetchProviderAccountLabel(
  provider: OAuthProviderId,
  accessToken: string
): Promise<string> {
  if (provider === 'github') {
    const res = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ZEVRA-App',
      },
    });
    if (!res.ok) throw new Error(`GitHub user check HTTP ${res.status}`);
    const data = (await res.json()) as { login?: string; name?: string };
    return data.login ? `@${data.login}` : data.name || 'GitHub User';
  }

  if (provider === 'google_drive') {
    const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new Error(`Google Drive check HTTP ${res.status}`);
    const data = (await res.json()) as {
      user?: { displayName?: string; emailAddress?: string };
    };
    return data.user?.emailAddress || data.user?.displayName || 'Google Drive';
  }

  if (provider === 'notion') {
    const res = await fetch('https://api.notion.com/v1/users/me', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Notion-Version': '2022-06-28',
      },
    });
    if (!res.ok) throw new Error(`Notion user check HTTP ${res.status}`);
    const data = (await res.json()) as {
      name?: string;
      bot?: { workspace_name?: string };
    };
    return data.bot?.workspace_name || data.name || 'Notion Workspace';
  }

  // Canva
  const res = await fetch('https://api.canva.com/rest/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Canva profile check HTTP ${res.status}`);
  const data = (await res.json()) as { profile?: { display_name?: string } };
  return data.profile?.display_name || 'Canva Account';
}

export async function refreshProviderAccessToken(
  provider: OAuthProviderId,
  refreshToken: string
): Promise<{ accessToken: string; refreshToken: string | null; expiresAt: string | null }> {
  const cfg = OAUTH_PROVIDERS[provider];
  const creds = getProviderCredentials(provider);
  if (!creds) {
    throw new Error(`${provider} OAuth credentials not configured.`);
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    Accept: 'application/json',
  };

  if (cfg.clientAuth === 'basic') {
    headers.Authorization = buildBasicAuthHeader(creds.clientId, creds.clientSecret);
  } else {
    body.set('client_id', creds.clientId);
    body.set('client_secret', creds.clientSecret);
  }

  const res = await fetch(cfg.tokenUrl, {
    method: 'POST',
    headers,
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error(`${provider} refresh HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };

  if (!data.access_token) {
    throw new Error(`${provider} refresh returned no access_token`);
  }

  const expiresAt =
    typeof data.expires_in === 'number' && data.expires_in > 0
      ? new Date(Date.now() + data.expires_in * 1000).toISOString()
      : null;

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresAt,
  };
}

export async function revokeProviderTokenBestEffort(
  provider: OAuthProviderId,
  accessToken: string | null,
  refreshToken: string | null
): Promise<void> {
  const creds = getProviderCredentials(provider);
  if (!creds) return;

  try {
    if (provider === 'google_drive') {
      const tokenToRevoke = refreshToken || accessToken;
      if (!tokenToRevoke) return;
      await fetch(
        `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokenToRevoke)}`,
        { method: 'POST' }
      );
      return;
    }

    if (provider === 'github' && accessToken) {
      await fetch(`https://api.github.com/applications/${creds.clientId}/grant`, {
        method: 'DELETE',
        headers: {
          Authorization: buildBasicAuthHeader(creds.clientId, creds.clientSecret),
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'ZEVRA-App',
        },
        body: JSON.stringify({ access_token: accessToken }),
      });
      return;
    }

    if (provider === 'canva') {
      const tokenToRevoke = refreshToken || accessToken;
      if (!tokenToRevoke) return;
      await fetch('https://api.canva.com/rest/v1/oauth/revoke', {
        method: 'POST',
        headers: {
          Authorization: buildBasicAuthHeader(creds.clientId, creds.clientSecret),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ token: tokenToRevoke }).toString(),
      });
    }
  } catch {
    // Best-effort revocation must never block disconnect or account deletion
  }
}
