import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Active Journey',
};
import { getDashboardContext } from '@/lib/dashboard/context';
import { getUserQuota } from '@/lib/quota/user-token-quota';
import { getUserVaultItems } from '@/features/vault/services/vault-repository';
import { getMemberStats } from '@/lib/community/member-stats';
import DashboardHomeClient from '@/features/dashboard/DashboardHomeClient';
import type { PillarActivityLog } from '@/features/dashboard/types';

export default async function DashboardHubPage() {
  const { userId, profile, workspace } = await getDashboardContext();
  const supabase = await createClient();

  const [
    { data: authData },
    { data: logsData, count },
    vaultResult,
    memberStats,
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('pillar_activity_logs')
      .select('id, pillar_key, action, metadata, created_at', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(40),
    getUserVaultItems(userId, { limit: 16 }),
    getMemberStats(),
  ]);

  const tokenQuota = authData.user ? await getUserQuota(authData.user) : null;
  const logs = (logsData ?? []) as PillarActivityLog[];

  return (
    <DashboardHomeClient
      profile={profile}
      workspace={workspace}
      logs={logs}
      totalActivityCount={count ?? logs.length}
      tokenQuota={tokenQuota}
      vaultQuota={vaultResult.quota}
      vaultItems={vaultResult.items}
      memberStats={memberStats}
    />
  );
}
