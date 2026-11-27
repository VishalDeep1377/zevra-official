import { createClient } from '@/lib/supabase/server';

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from('profiles')
        .select('full_name, username, email, role, plan_tier, created_at')
        .eq('id', user.id)
        .maybeSingle()
    : { data: null };

  return (
    <>
      <section className="zd-hero-banner">
        <div>
          <p className="zd-eyebrow">MY ZEVRA · Account</p>
          <h1 className="zd-page-title">Profile &amp; Security</h1>
          <p className="zd-page-sub">
            Manage your ZEVRA identity, role permissions, and active authentication session.
          </p>
        </div>
      </section>

      <div className="zd-grid-3">
        <article className="zd-card">
          <span className="zd-card__num">IDENTITY</span>
          <h2 className="zd-card__title">{profile?.full_name || 'Member'}</h2>
          <p className="zd-card__desc">
            Username: <strong>@{profile?.username || 'member'}</strong>
            <br />
            Email: {profile?.email || user?.email}
          </p>
        </article>

        <article className="zd-card">
          <span className="zd-card__num">ACCESS TIER</span>
          <h2 className="zd-card__title">
            {(profile?.plan_tier || 'free').toUpperCase()} · {(profile?.role || 'member').toUpperCase()}
          </h2>
          <p className="zd-card__desc">
            Role and plan tier are protected at the database layer via RLS and immutable triggers.
          </p>
        </article>

        <article className="zd-card">
          <span className="zd-card__num">SESSION</span>
          <h2 className="zd-card__title">Active PKCE Session</h2>
          <p className="zd-card__desc">
            Signed in via Supabase Auth. Sign out below to revoke cookies on this browser.
          </p>
          <form action="/auth/signout" method="POST" style={{ marginTop: 8 }}>
            <button type="submit" className="zd-pill zd-pill--gold" style={{ cursor: 'pointer' }}>
              Sign Out
            </button>
          </form>
        </article>
      </div>
    </>
  );
}
