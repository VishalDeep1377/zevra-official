import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import DashboardShell from '@/features/dashboard/DashboardShell';
import { getDashboardContext } from '@/lib/dashboard/context';
import '../dashboard.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    template: '%s | MY ZEVRA',
    default: 'MY ZEVRA',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ profile, workspace }, cookieStore] = await Promise.all([
    getDashboardContext(),
    cookies(),
  ]);
  const collapsedCookie = cookieStore.get('zevra_sidebar_collapsed')?.value;
  const initialCollapsed = collapsedCookie === 'false' ? false : true;

  return (
    <DashboardShell
      profile={profile}
      workspace={workspace}
      initialCollapsed={initialCollapsed}
    >
      {children}
    </DashboardShell>
  );
}
