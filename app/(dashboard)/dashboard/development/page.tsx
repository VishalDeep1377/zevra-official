import type { Metadata } from 'next';
import PillarWorkspaceShell from '@/features/dashboard/PillarWorkspaceShell';
import { DEVELOPMENT_PILLAR } from '@/features/development';

export const metadata: Metadata = {
  title: '04 Development',
};

export default function DevelopmentPage() {
  return <PillarWorkspaceShell pillar={DEVELOPMENT_PILLAR} />;
}
