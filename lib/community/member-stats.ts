import { unstable_noStore as noStore } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export interface MemberStats {
  profilesCount: number;
  applicationsCount: number;
  approvedApplicationsCount: number;
}

const DEFAULT_STATS: MemberStats = {
  profilesCount: 0,
  applicationsCount: 0,
  approvedApplicationsCount: 0,
};

/**
 * Fetches live aggregate member & applicant counts via the SECURITY DEFINER
 * `public.get_member_stats()` RPC with `noStore()` so Next.js never serves
 * a stale cached count.
 */
export async function getMemberStats(): Promise<MemberStats> {
  noStore();
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('get_member_stats');
    if (error || !data) {
      return DEFAULT_STATS;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row !== 'object') {
      return DEFAULT_STATS;
    }

    const r = row as Record<string, unknown>;
    return {
      profilesCount: Number(r.profiles_count ?? 0) || 0,
      applicationsCount: Number(r.applications_count ?? 0) || 0,
      approvedApplicationsCount: Number(r.approved_applications_count ?? 0) || 0,
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export interface PublicCommunityAuthorRow {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string | null;
  member_number: number | null;
  role: string;
}

/**
 * Fetches safe public author fields for Community posts, reviews, squads,
 * mentors, and Arena hosts via `public.get_public_community_authors`,
 * falling back to direct `profiles` query if the RPC is not yet deployed.
 */
export async function getPublicCommunityAuthors(
  userIds: string[]
): Promise<Map<string, PublicCommunityAuthorRow>> {
  const map = new Map<string, PublicCommunityAuthorRow>();
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return map;

  try {
    const supabase = await createClient();
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      'get_public_community_authors',
      { p_user_ids: uniqueIds }
    );

    let rows: Record<string, unknown>[] = [];
    if (!rpcError && Array.isArray(rpcData)) {
      rows = rpcData as Record<string, unknown>[];
    } else {
      const { data: fallbackData } = await supabase
        .from('profiles')
        .select('id, username, full_name, avatar_url, member_number, role')
        .in('id', uniqueIds);
      rows = (fallbackData ?? []) as Record<string, unknown>[];
    }

    for (const row of rows) {
      const id = String(row.id ?? '');
      if (!id) continue;
      map.set(id, {
        id,
        username: String(row.username ?? 'builder'),
        full_name: String(row.full_name ?? '') || 'ZEVRA Builder',
        avatar_url: (row.avatar_url as string | null) ?? null,
        member_number:
          row.member_number !== null && row.member_number !== undefined
            ? Number(row.member_number)
            : null,
        role: String(row.role ?? 'member'),
      });
    }
  } catch {
    // Non-fatal
  }

  return map;
}
