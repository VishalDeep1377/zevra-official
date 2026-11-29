import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { SearchParams } from 'next/dist/server/request/search-params';

export const dynamic = 'force-dynamic';

/** Legacy ?tab= -> new sub-route mapping */
const TAB_TO_ROUTE: Record<string, string> = {
  pulse:   '/dashboard/community/pulse',
  squads:  '/dashboard/community/squads',
  mentors: '/dashboard/community/mentors',
  arena:   '/dashboard/community/arena',
  career:  '/dashboard/community/studio',
  studio:  '/dashboard/community/studio',
};

interface CommunityPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function CommunityPage({ searchParams }: CommunityPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Preserve legacy ?tab= links
  const params = await searchParams;
  const tab = typeof params.tab === 'string' ? params.tab : null;
  const destination = (tab && TAB_TO_ROUTE[tab]) || '/dashboard/community/pulse';
  redirect(destination);
}
