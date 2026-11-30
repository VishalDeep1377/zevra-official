import type { Metadata } from 'next';
import { IntelligenceWorkspace } from '@/features/intelligence';

export const metadata: Metadata = {
  title: '01 Intelligence',
};
import { loadIntelligenceBootstrap } from '@/features/intelligence/services/repository';
import { getDashboardContext } from '@/lib/dashboard/context';
import { getUserQuota } from '@/lib/quota/user-token-quota';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function IntelligencePage() {
  const [{ userId, workspace }, supabase] = await Promise.all([
    getDashboardContext(),
    createClient(),
  ]);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [bootstrap, initialQuota] = await Promise.all([
    loadIntelligenceBootstrap(userId),
    user
      ? getUserQuota(user)
      : Promise.resolve({
          tokensUsed: 0,
          tokenLimit: 16000,
          remaining: 16000,
          resetsAt: new Date(Date.now() + 86_400_000).toISOString(),
          isExhausted: false,
        }),
  ]);

  return (
    <IntelligenceWorkspace
      workspaceId={workspace.id}
      initialQuota={initialQuota}
      initialThreads={bootstrap.threads}
      initialDocuments={bootstrap.documents}
      initialMemories={bootstrap.memories}
      initialPrompts={bootstrap.prompts}
      initialArtifacts={bootstrap.artifacts}
      initialTaskPlans={bootstrap.taskPlans}
    />
  );
}
