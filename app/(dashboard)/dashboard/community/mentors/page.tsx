import type { SearchParams } from 'next/dist/server/request/search-params';
import { CommunityWorkspace } from '@/features/community';
import { loadSectionData } from '../_lib/load-section';

export const dynamic = 'force-dynamic';

interface MentorsPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function MentorsPage({ searchParams }: MentorsPageProps) {
  const { initialData } = await loadSectionData();
  const params = await searchParams;
  const projectId = typeof params.projectId === 'string' ? params.projectId : null;
  return (
    <CommunityWorkspace
      initialData={initialData}
      section="mentors"
      initialProjectId={projectId}
    />
  );
}
