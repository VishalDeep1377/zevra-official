import { createClient as createAdminClient } from '@supabase/supabase-js';
import type { User } from '@supabase/supabase-js';
import { ensureUserProfile } from '@/features/intelligence/services/repository';
import { createClient } from '@/lib/supabase/server';
import type {
  AvailabilityStatus,
  BuilderProfile,
  ProfileVisibility,
  PublicBuilderProfile,
  SocialLinks,
  StreakStats,
} from '../types';
import { aggregateUserStreak } from './streak-engine';

const PUBLIC_PROFILE_COLUMNS =
  'id, username, full_name, avatar_url, member_number, role, department, graduation_year, availability_status, social_links, profile_visibility, created_at';

function getAdminClientOrNull() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createAdminClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function normalizeProfileRow(
  row: Record<string, unknown>,
  fallbackUser?: User
): PublicBuilderProfile {
  const meta = (fallbackUser?.user_metadata ?? {}) as Record<string, string | undefined>;
  const fullName =
    String(row.full_name ?? '').trim() ||
    meta.full_name ||
    meta.name ||
    fallbackUser?.email?.split('@')[0] ||
    'ZEVRA Builder';

  return {
    id: String(row.id),
    username: String(row.username ?? 'builder'),
    full_name: fullName,
    avatar_url: (row.avatar_url as string | null) ?? meta.avatar_url ?? meta.picture ?? null,
    member_number:
      row.member_number !== null && row.member_number !== undefined
        ? Number(row.member_number)
        : null,
    role: ((row.role as PublicBuilderProfile['role']) ?? 'member'),
    department: (row.department as string | null) ?? null,
    graduation_year:
      row.graduation_year !== null && row.graduation_year !== undefined
        ? Number(row.graduation_year)
        : null,
    availability_status:
      ((row.availability_status as AvailabilityStatus) ?? 'open_hackathon'),
    social_links: ((row.social_links as SocialLinks) ?? {}),
    profile_visibility: ((row.profile_visibility as ProfileVisibility) ?? 'public'),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function getBuilderProfile(user: User): Promise<BuilderProfile> {
  await ensureUserProfile(user);
  const supabase = await createClient();

  const { data } = await supabase
    .from('profiles')
    .select(`${PUBLIC_PROFILE_COLUMNS}, email`)
    .eq('id', user.id)
    .maybeSingle();

  if (data) {
    const pub = normalizeProfileRow(data as Record<string, unknown>, user);
    return {
      ...pub,
      email: String((data as { email?: string }).email ?? user.email ?? ''),
    };
  }

  const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
  const fallbackName = meta.full_name || meta.name || user.email?.split('@')[0] || 'ZEVRA Builder';
  const baseSlug =
    fallbackName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 22) || 'builder';

  return {
    id: user.id,
    username: `${baseSlug}-${user.id.slice(0, 6)}`,
    full_name: fallbackName,
    email: user.email || '',
    avatar_url: meta.avatar_url || meta.picture || null,
    member_number: 1,
    role: 'member',
    department: 'SRMIST · Computer Applications',
    graduation_year: null,
    availability_status: 'open_hackathon',
    social_links: {},
    profile_visibility: 'public',
    created_at: user.created_at || new Date().toISOString(),
  };
}

export type PublicProfileLoadResult =
  | { status: 'not_found' }
  | { status: 'private' }
  | { status: 'club_only_requires_auth'; username: string }
  | { status: 'ok'; profile: PublicBuilderProfile; streak: StreakStats };

export async function getPublicBuilderProfile(
  rawUsername: string,
  viewerUserId: string | null
): Promise<PublicProfileLoadResult> {
  const cleanUsername = rawUsername.trim().toLowerCase();
  if (!cleanUsername) return { status: 'not_found' };

  const admin = getAdminClientOrNull();
  const client = admin ?? (await createClient());

  const { data, error } = await client
    .from('profiles')
    .select(PUBLIC_PROFILE_COLUMNS)
    .eq('username', cleanUsername)
    .maybeSingle();

  if (error || !data) {
    return { status: 'not_found' };
  }

  const profile = normalizeProfileRow(data as Record<string, unknown>);

  if (profile.profile_visibility === 'private' && viewerUserId !== profile.id) {
    return { status: 'private' };
  }

  if (profile.profile_visibility === 'club_only' && !viewerUserId) {
    return { status: 'club_only_requires_auth', username: profile.username };
  }

  const streak = await aggregateUserStreak(profile.id, { useAdmin: true });
  return { status: 'ok', profile, streak };
}
