import { NextResponse } from 'next/server';
import {
  isProviderConfigured,
  OAUTH_PROVIDER_LIST,
  OAUTH_PROVIDERS,
} from '@/features/settings/oauth/providers';
import type { ConnectedAppView, OAuthProviderId } from '@/features/settings/types';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('dashboardApi', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  // Explicit non-token column allowlist
  const { data: rows } = await supabase
    .from('user_connected_apps')
    .select(
      'id, provider, status, provider_account_label, scopes, last_synced_at, connected_at'
    )
    .eq('user_id', user.id);

  const byProvider = new Map<
    OAuthProviderId,
    {
      status: 'connected' | 'expired' | 'revoked';
      provider_account_label: string | null;
      scopes: string[];
      last_synced_at: string | null;
      connected_at: string | null;
    }
  >();

  for (const r of rows ?? []) {
    const p = r.provider as OAuthProviderId;
    if (p in OAUTH_PROVIDERS) {
      byProvider.set(p, {
        status: r.status as 'connected' | 'expired' | 'revoked',
        provider_account_label: r.provider_account_label ?? null,
        scopes: Array.isArray(r.scopes) ? (r.scopes as string[]) : [],
        last_synced_at: r.last_synced_at ?? null,
        connected_at: r.connected_at ?? null,
      });
    }
  }

  const apps: ConnectedAppView[] = OAUTH_PROVIDER_LIST.map((cfg) => {
    const row = byProvider.get(cfg.id);
    return {
      provider: cfg.id,
      name: cfg.name,
      description: cfg.description,
      configured: isProviderConfigured(cfg.id),
      status: row ? row.status : 'not_connected',
      providerAccountLabel: row?.provider_account_label ?? null,
      scopes: row?.scopes ?? [],
      scopeLabels: cfg.scopeLabels,
      lastSyncedAt: row?.last_synced_at ?? null,
      connectedAt: row?.connected_at ?? null,
    };
  });

  return NextResponse.json({ apps });
}
