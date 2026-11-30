import type { Metadata } from 'next';
import PillarWorkspaceShell from '@/features/dashboard/PillarWorkspaceShell';
import { RESEARCH_PILLAR } from '@/features/research';

export const metadata: Metadata = {
  title: '06 Research',
};

export default function ResearchPage() {
  return <PillarWorkspaceShell pillar={RESEARCH_PILLAR} />;
}
