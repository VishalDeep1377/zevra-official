import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Knowledge Vault',
};
import VaultWorkspace from '@/features/vault/components/VaultWorkspace';
import { getUserVaultItems } from '@/features/vault/services/vault-repository';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function VaultPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/dashboard/vault');
  }

  const { items, quota, migrated } = await getUserVaultItems(user.id);

  return (
    <VaultWorkspace
      initialItems={items}
      initialQuota={quota}
      section="all"
      migrated={migrated}
    />
  );
}
