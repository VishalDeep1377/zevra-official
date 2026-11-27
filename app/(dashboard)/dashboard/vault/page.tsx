import VaultWorkspace from '@/features/vault/components/VaultWorkspace';
import { getUserVaultItems } from '@/features/vault/services/vault-repository';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface VaultPageProps {
  searchParams: Promise<{ pillar?: string }>;
}

export default async function VaultPage({ searchParams }: VaultPageProps) {
  const [{ pillar }, supabase] = await Promise.all([searchParams, createClient()]);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const result = user ? await getUserVaultItems(user.id) : { items: [], migrated: false };

  return <VaultWorkspace initialItems={result.items} initialPillarFilter={pillar} />;
}
