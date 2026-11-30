import type { Metadata } from 'next';
import PillarWorkspaceShell from '@/features/dashboard/PillarWorkspaceShell';
import { LEARNING_PILLAR } from '@/features/learning';

export const metadata: Metadata = {
  title: '03 Learning',
};

export default function LearningPage() {
  return <PillarWorkspaceShell pillar={LEARNING_PILLAR} />;
}
