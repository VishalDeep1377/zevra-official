import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { DashboardProfile, DashboardWorkspace } from '@/features/dashboard/types';

export interface DashboardContextData {
  userId: string;
  profile: DashboardProfile;
  workspace: DashboardWorkspace;
}

/**
 * Per-request deduplicated loader for auth user, profile, and active workspace.
 * Shared across app/(dashboard)/dashboard/layout.tsx and page.tsx.
 */
export const getDashboardContext = cache(async (): Promise<DashboardContextData> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/dashboard');
  }

  const [{ data: profileRow }, { data: workspaceRow }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, full_name, username, avatar_url, role, plan_tier, onboarding_completed')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('workspaces')
      .select('id, name, slug, is_default')
      .eq('owner_id', user.id)
      .order('is_default', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const meta = user.user_metadata as Record<string, string | undefined> | undefined;
  const fallbackName = meta?.full_name || meta?.name || user.email?.split('@')[0] || 'Member';

  const profile: DashboardProfile = profileRow ?? {
    id: user.id,
    email: user.email || '',
    full_name: fallbackName,
    username: fallbackName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    avatar_url: meta?.avatar_url || meta?.picture || null,
    role: 'member',
    plan_tier: 'free',
    onboarding_completed: false,
  };

  const workspace: DashboardWorkspace = workspaceRow ?? {
    id: 'default-workspace',
    name: 'My ZEVRA',
    slug: 'my-zevra',
    is_default: true,
  };

  return {
    userId: user.id,
    profile,
    workspace,
  };
});
