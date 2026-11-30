import type { Metadata } from 'next';
import PillarWorkspaceShell from '@/features/dashboard/PillarWorkspaceShell';
import { CREATIVITY_PILLAR } from '@/features/creativity';

export const metadata: Metadata = {
  title: '05 Creativity',
};

export default function CreativityPage() {
  return <PillarWorkspaceShell pillar={CREATIVITY_PILLAR} />;
}
