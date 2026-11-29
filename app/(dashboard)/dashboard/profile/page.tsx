import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getDashboardContext } from '@/lib/dashboard/context';
import {
  aggregateUserStreak,
  BuilderProfileWorkspace,
  ensureDailyProfileCheckIn,
  getBuilderProfile,
  getVerifiedBadgesForUser,
} from '@/features/profile';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Builder Profile | ZEVRA',
  description: 'Your 3D ZEVRA Member ID Card and 52-week 8-Pillar Proof of Work.',
};

export default async function DashboardProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const context = await getDashboardContext();
  await ensureDailyProfileCheckIn(user.id, context?.workspace?.id);

  const [profile, stats, verifiedBadges] = await Promise.all([
    getBuilderProfile(user),
    aggregateUserStreak(user.id),
    getVerifiedBadgesForUser(user.id),
  ]);

  return (
    <BuilderProfileWorkspace
      initialProfile={profile}
      stats={stats}
      isOwner={true}
      verifiedBadges={verifiedBadges}
    />
  );
}
