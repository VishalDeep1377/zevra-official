import PillarWorkspaceShell from '@/features/dashboard/PillarWorkspaceShell';
import { LEARNING_PILLAR } from '@/features/learning';

export default function LearningPage() {
  return <PillarWorkspaceShell pillar={LEARNING_PILLAR} />;
}
