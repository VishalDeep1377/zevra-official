import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SettingsHub } from '@/features/settings/components/SettingsHub';
import type { SettingsInitialProfile } from '@/features/settings/components/ProfileSecurityTab';
import type { SettingsTab } from '@/features/settings/types';
import { getDashboardContext } from '@/lib/dashboard/context';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Account & Settings | ZEVRA',
  description: 'Manage your ZEVRA security, connected OAuth apps, and privacy controls.',
};

interface SettingsPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/dashboard/settings');
  }

  const [{ profile }, { data: extraRow }, resolvedParams] = await Promise.all([
    getDashboardContext(),
    supabase
      .from('profiles')
      .select(
        'member_number, department, graduation_year, availability_status, profile_visibility, social_links'
      )
      .eq('id', user.id)
      .maybeSingle(),
    searchParams,
  ]);

  const rawTab = resolvedParams?.tab;
  const initialTab: SettingsTab =
    rawTab === 'integrations' || rawTab === 'privacy' || rawTab === 'notifications'
      ? rawTab
      : 'profile';

  const initialProfile: SettingsInitialProfile = {
    full_name: profile.full_name,
    username: profile.username,
    email: profile.email || user.email || '',
    avatar_url: profile.avatar_url,
    role: profile.role,
    plan_tier: profile.plan_tier,
    member_number: extraRow?.member_number ?? null,
    department: extraRow?.department ?? null,
    graduation_year: extraRow?.graduation_year ?? null,
    availability_status: extraRow?.availability_status ?? 'open_hackathon',
    profile_visibility: extraRow?.profile_visibility ?? 'public',
    social_links: (extraRow?.social_links as Record<string, string | undefined>) ?? {},
  };

  return <SettingsHub initialProfile={initialProfile} initialTab={initialTab} />;
}
