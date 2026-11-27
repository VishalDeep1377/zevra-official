import { createClient } from '@/lib/supabase/server';
import { getDashboardContext } from '@/lib/dashboard/context';
import DashboardHomeClient from '@/features/dashboard/DashboardHomeClient';
import type { PillarActivityLog } from '@/features/dashboard/types';

export default async function DashboardHubPage() {
  const { userId, profile, workspace } = await getDashboardContext();
  const supabase = await createClient();

  const { data: logsData, count } = await supabase
    .from('pillar_activity_logs')
    .select('id, pillar_key, action, metadata, created_at', { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  const logs = (logsData ?? []) as PillarActivityLog[];

  return (
    <DashboardHomeClient
      profile={profile}
      workspace={workspace}
      logs={logs}
      totalActivityCount={count ?? logs.length}
    />
  );
}
