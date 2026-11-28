import { NextResponse } from 'next/server';
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { decryptOAuthToken } from '@/features/settings/oauth/crypto';
import {
  parseProviderId,
  revokeProviderTokenBestEffort,
} from '@/features/settings/oauth/providers';
import { checkRateLimit } from '@/lib/ratelimit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const DeleteAccountSchema = z.object({
  confirmationText: z.literal('DELETE MY ACCOUNT'),
  password: z.string().min(1).max(128).optional(),
});

const FRESH_OAUTH_WINDOW_MS = 15 * 60 * 1000;

async function clearUserBucketFolder(
  admin: ReturnType<typeof createAdminClient>,
  bucket: string,
  userId: string
) {
  try {
    const { data: items } = await admin.storage.from(bucket).list(userId, { limit: 100 });
    if (items && items.length > 0) {
      const paths = items.map((item) => `${userId}/${item.name}`);
      await admin.storage.from(bucket).remove(paths);
    }
  } catch {
    // Non-fatal if bucket does not exist
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = DeleteAccountSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Type DELETE MY ACCOUNT exactly to confirm.' },
      { status: 400 }
    );
  }

  const rl = await checkRateLimit('settingsDelete', user.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many deletion attempts. Please wait before trying again.' },
      { status: 429 }
    );
  }

  // Enforce AAL2 if MFA is enrolled
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
    return NextResponse.json(
      {
        error: 'Two-factor verification is required before deleting your account.',
        code: 'AAL2_REQUIRED',
      },
      { status: 403 }
    );
  }

  // Re-authentication check
  const hasPasswordIdentity = Boolean(
    user.identities?.some((ident) => ident.provider === 'email')
  );

  if (hasPasswordIdentity) {
    if (!parsed.data.password || !user.email) {
      return NextResponse.json(
        { error: 'Enter your current password to delete your account.' },
        { status: 400 }
      );
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!url || !anonKey) {
      return NextResponse.json({ error: 'Server auth configuration incomplete.' }, { status: 500 });
    }

    // Cookie-less client so session cookies are never overwritten
    const verifyClient = createSupabaseJsClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: pwErr } = await verifyClient.auth.signInWithPassword({
      email: user.email,
      password: parsed.data.password,
    });
    if (pwErr) {
      return NextResponse.json({ error: 'Incorrect password.' }, { status: 403 });
    }
  } else {
    const lastSignInMs = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : 0;
    if (!lastSignInMs || Date.now() - lastSignInMs > FRESH_OAUTH_WINDOW_MS) {
      return NextResponse.json(
        {
          error:
            'For your security, please sign out and sign back in within the last 15 minutes before deleting your account.',
        },
        { status: 403 }
      );
    }
  }

  const admin = createAdminClient();

  // 1. Best-effort provider token revocation BEFORE anything else
  //    (user_connected_apps rows cascade-delete automatically when deleteUser removes the profile)
  try {
    const { data: apps } = await admin
      .from('user_connected_apps')
      .select('provider, access_token_encrypted, refresh_token_encrypted')
      .eq('user_id', user.id);

    for (const app of apps ?? []) {
      const providerId = parseProviderId(String(app.provider));
      if (!providerId) continue;
      try {
        const accessToken = app.access_token_encrypted
          ? decryptOAuthToken(app.access_token_encrypted)
          : null;
        const refreshToken = app.refresh_token_encrypted
          ? decryptOAuthToken(app.refresh_token_encrypted)
          : null;
        await revokeProviderTokenBestEffort(providerId, accessToken, refreshToken);
      } catch {
        // Best-effort per provider
      }
    }
  } catch {
    // Non-fatal
  }

  // 2. Delete Storage objects owned by the user (avatars bucket; PDFs are stored in Postgres RAG tables)
  await clearUserBucketFolder(admin, 'avatars', user.id);

  // 3. Delete Auth user (cascades public.profiles and all dependent tables)
  const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
  if (delErr) {
    console.error('[settings/account/delete] admin.deleteUser failed:', delErr.message);
    return NextResponse.json({ error: 'Unable to delete account right now.' }, { status: 500 });
  }

  // 4. Clear SSR auth cookies
  await supabase.auth.signOut({ scope: 'local' }).catch(() => null);

  return NextResponse.json({ ok: true, redirectTo: '/' });
}
