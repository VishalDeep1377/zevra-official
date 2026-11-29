import { CommunityWorkspace } from '@/features/community';
import { loadSectionData } from '../_lib/load-section';

export const dynamic = 'force-dynamic';

export default async function SquadsPage() {
  const { initialData } = await loadSectionData();
  return <CommunityWorkspace initialData={initialData} section="squads" />;
}
