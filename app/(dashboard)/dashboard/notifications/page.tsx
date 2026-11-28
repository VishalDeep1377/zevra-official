import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { NotificationsCenter } from '@/features/notifications/components/NotificationsCenter';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Notifications | ZEVRA',
  description: 'In-app security alerts, tool completion updates, and announcements.',
};

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/dashboard/notifications');
  }

  return <NotificationsCenter />;
}
