import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { PILLARS } from '@/lib/pillars/registry';
import type { PillarKey } from '@/lib/pillars/registry';
import VaultWorkspace from '@/features/vault/components/VaultWorkspace';
import { getUserVaultItems } from '@/features/vault/services/vault-repository';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface VaultPillarPageProps {
  params: Promise<{ pillar: string }>;
}

export async function generateMetadata({ params }: VaultPillarPageProps): Promise<Metadata> {
  const { pillar } = await params;
  const matched = PILLARS.find((p) => p.key === pillar);
  if (!matched) return { title: 'Knowledge Vault' };
  return { title: `${matched.number} ${matched.name} · Knowledge Vault` };
}

export async function generateStaticParams() {
  return PILLARS.map((p) => ({ pillar: p.key }));
}

export default async function VaultPillarPage({ params }: VaultPillarPageProps) {
  const { pillar } = await params;

  const matchedPillar = PILLARS.find((p) => p.key === pillar);
  if (!matchedPillar) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/dashboard/vault/' + pillar);
  }

  const { items, quota, migrated } = await getUserVaultItems(user.id, {
    pillar: pillar as PillarKey,
  });

  return (
    <VaultWorkspace
      initialItems={items}
      initialQuota={quota}
      section={pillar as PillarKey}
      migrated={migrated}
    />
  );
}
