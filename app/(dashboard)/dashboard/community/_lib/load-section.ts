import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { loadCommunityBootstrap } from '@/features/community/services/community-repository';

/**
 * Shared auth guard + data loader for all 5 Community sub-route pages.
 * Redirects to /login if unauthenticated.
 */
export async function loadSectionData() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const initialData = await loadCommunityBootstrap(user.id);
  return { initialData };
}
