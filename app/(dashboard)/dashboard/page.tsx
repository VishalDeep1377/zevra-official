import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { PILLARS } from '@/lib/pillars/registry';
import { PillarIcon } from '@/features/dashboard/PillarIcon';

export default async function DashboardHubPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from('profiles')
        .select('full_name, role, plan_tier')
        .eq('id', user.id)
        .maybeSingle()
    : { data: null };

  const displayName =
    profile?.full_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Builder';

  return (
    <>
      <section className="zd-hero-banner">
        <div>
          <p className="zd-eyebrow">MY ZEVRA · Personal Hub</p>
          <h1 className="zd-page-title">Welcome back, {displayName}.</h1>
          <p className="zd-page-sub">
            One connected space to think, learn, create, and build. Launch any of the 8 ZEVRA
            pillars below—your workspace context and history stay synced across every module.
          </p>
        </div>
        <div className="zd-badges">
          <span className="zd-pill zd-pill--gold">
            Plan: {(profile?.plan_tier || 'free').toUpperCase()}
          </span>
          <span className="zd-pill">
            Role: {(profile?.role || 'member').toUpperCase()}
          </span>
        </div>
      </section>

      <section aria-label="All 8 ZEVRA Pillars">
        <div className="zd-grid-8">
          {PILLARS.map((pillar) => (
            <Link
              key={pillar.key}
              href={pillar.route}
              className="zd-card zd-card--interactive"
            >
              <div className="zd-card__top">
                <span className="zd-card__num" style={{ color: pillar.accent }}>
                  {pillar.number}
                </span>
                <span style={{ color: pillar.accent, display: 'inline-flex' }}>
                  <PillarIcon pillarKey={pillar.key} size={20} />
                </span>
              </div>
              <div>
                <h2 className="zd-card__title">{pillar.name}</h2>
                <p className="zd-card__sub" style={{ color: pillar.accent }}>
                  {pillar.subtitle}
                </p>
              </div>
              <p className="zd-card__desc">{pillar.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
