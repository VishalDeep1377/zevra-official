import type { Metadata } from 'next';
import { CommunityWorkspace } from '@/features/community';
import { loadSectionData } from '../_lib/load-section';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pulse · 08 Community',
};

export default async function PulsePage() {
  const { initialData } = await loadSectionData();
  return <CommunityWorkspace initialData={initialData} section="pulse" />;
}
