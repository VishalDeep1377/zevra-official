import type { Metadata } from 'next';
import PillarWorkspaceShell from '@/features/dashboard/PillarWorkspaceShell';
import { AUTOMATION_PILLAR } from '@/features/automation';

export const metadata: Metadata = {
  title: '07 Automation',
};

export default function AutomationPage() {
  return <PillarWorkspaceShell pillar={AUTOMATION_PILLAR} />;
}
