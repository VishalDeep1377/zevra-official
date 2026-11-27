import { NextResponse } from 'next/server';
import { loadDiscoveryCatalog } from '@/features/discovery/services/catalog-repository';
import type { DiscoveryItemType, PricingTier } from '@/features/discovery/types';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') ?? undefined;
  const itemType = (searchParams.get('type') as DiscoveryItemType | 'all' | null) ?? 'all';
  const pricingTier = (searchParams.get('tier') as PricingTier | 'all' | null) ?? 'all';
  const category = searchParams.get('category') ?? 'all';

  const result = await loadDiscoveryCatalog({
    query,
    itemType,
    pricingTier,
    category,
  });

  return NextResponse.json(result);
}
