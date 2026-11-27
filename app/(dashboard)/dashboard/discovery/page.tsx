import {
  DiscoveryWorkspace,
} from '@/features/discovery';
import {
  getRecentDiscoveryRuns,
  getUserDiscoveryBookmarks,
  loadDiscoveryCatalog,
} from '@/features/discovery/services/catalog-repository';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function DiscoveryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [catalog, bookmarks, recentRuns] = await Promise.all([
    loadDiscoveryCatalog(),
    user ? getUserDiscoveryBookmarks(user.id) : Promise.resolve([]),
    user ? getRecentDiscoveryRuns(user.id, 4) : Promise.resolve([]),
  ]);

  return (
    <DiscoveryWorkspace
      workspaceName="My ZEVRA"
      initialCatalog={catalog.items}
      catalogSource={catalog.source}
      initialBookmarks={bookmarks}
      initialRuns={recentRuns}
    />
  );
}
