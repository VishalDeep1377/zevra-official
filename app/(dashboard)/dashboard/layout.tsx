import DashboardShell from '@/features/dashboard/DashboardShell';
import { getDashboardContext } from '@/lib/dashboard/context';
import '../dashboard.css';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, workspace } = await getDashboardContext();

  return (
    <DashboardShell profile={profile} workspace={workspace}>
      {children}
    </DashboardShell>
  );
}
