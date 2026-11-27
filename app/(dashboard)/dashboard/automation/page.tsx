import PillarWorkspaceShell from '@/features/dashboard/PillarWorkspaceShell';
import { AUTOMATION_PILLAR } from '@/features/automation';

export default function AutomationPage() {
  return <PillarWorkspaceShell pillar={AUTOMATION_PILLAR} />;
}
