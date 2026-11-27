import PillarWorkspaceShell from '@/features/dashboard/PillarWorkspaceShell';
import { DEVELOPMENT_PILLAR } from '@/features/development';

export default function DevelopmentPage() {
  return <PillarWorkspaceShell pillar={DEVELOPMENT_PILLAR} />;
}
