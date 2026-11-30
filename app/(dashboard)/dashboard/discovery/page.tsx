import type { Metadata } from 'next';
import {
  DiscoveryWorkspace,
} from '@/features/discovery';

export const metadata: Metadata = {
  title: '02 Discovery',
};
import {
  getRecentDiscoveryRuns,
  getUserDiscoveryBookmarks,
  loadDiscoveryCatalog,
} from '@/features/discovery/services/catalog-repository';
import { getUserQuota } from '@/lib/quota/user-token-quota';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function DiscoveryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [catalog, bookmarks, recentRuns, initialQuota] = await Promise.all([
    loadDiscoveryCatalog(),
    user ? getUserDiscoveryBookmarks(user.id) : Promise.resolve([]),
    user ? getRecentDiscoveryRuns(user.id, 4) : Promise.resolve([]),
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
    <DiscoveryWorkspace
      workspaceName="My ZEVRA"
      initialCatalog={catalog.items}
      catalogSource={catalog.source}
      initialBookmarks={bookmarks}
      initialRuns={recentRuns}
      initialQuota={initialQuota}
    />
  );
}
