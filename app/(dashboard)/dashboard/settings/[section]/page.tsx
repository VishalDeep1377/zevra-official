import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { SettingsHub } from '@/features/settings/components/SettingsHub';
import type { SettingsInitialProfile } from '@/features/settings/components/ProfileSecurityTab';
import type { SettingsTab } from '@/features/settings/types';
import { getDashboardContext } from '@/lib/dashboard/context';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const SECTION_TAB_MAP: Record<string, SettingsTab> = {
  security:      'profile',
  integrations:  'integrations',
  privacy:       'privacy',
  notifications: 'notifications',
};

const SECTION_LABELS: Record<string, string> = {
  security:      'Profile & Security',
  integrations:  'Connected Apps',
  privacy:       'Privacy & Data',
  notifications: 'Notifications',
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const label = SECTION_LABELS[section];
  if (!label) return { title: 'Settings | ZEVRA' };
  return {
    title: `${label} · Settings | ZEVRA`,
    description: `Manage your ZEVRA ${label.toLowerCase()} settings.`,
  };
}

export function generateStaticParams() {
  return Object.keys(SECTION_TAB_MAP).map((section) => ({ section }));
}

interface SettingsSectionPageProps {
  params: Promise<{ section: string }>;
}

export default async function SettingsSectionPage({ params }: SettingsSectionPageProps) {
  const { section } = await params;

  const tab = SECTION_TAB_MAP[section];
  if (!tab) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/dashboard/settings/${section}`);
  }

  const [{ profile }, { data: extraRow }] = await Promise.all([
    getDashboardContext(),
    supabase
      .from('profiles')
      .select(
        'member_number, department, graduation_year, availability_status, profile_visibility, social_links'
      )
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  const initialProfile: SettingsInitialProfile = {
    full_name:           profile.full_name,
    username:            profile.username,
    email:               profile.email || user.email || '',
    avatar_url:          profile.avatar_url,
    role:                profile.role,
    plan_tier:           profile.plan_tier,
    member_number:       extraRow?.member_number ?? null,
    department:          extraRow?.department ?? null,
    graduation_year:     extraRow?.graduation_year ?? null,
    availability_status: extraRow?.availability_status ?? 'open_hackathon',
    profile_visibility:  extraRow?.profile_visibility ?? 'public',
    social_links:        (extraRow?.social_links as Record<string, string | undefined>) ?? {},
  };

  return <SettingsHub initialProfile={initialProfile} initialTab={tab} />;
}
