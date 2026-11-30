import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Lock, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import {
  BuilderProfileWorkspace,
  getPublicBuilderProfile,
} from '@/features/profile';
import '@/features/profile/profile.css';

export const dynamic = 'force-dynamic';

interface PublicProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: PublicProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const result = await getPublicBuilderProfile(username, user?.id ?? null);
  if (result.status !== 'ok') {
    return {
      title: 'ZEVRA Builder Profile',
      description: 'ZEVRA AI & Builder Collective Member Profile.',
      robots: { index: false, follow: false },
    };
  }

  const isPublicProfile = result.profile.profile_visibility === 'public';
  const displayName = result.profile.full_name || `@${result.profile.username}`;
  return {
    title: `${displayName} (@${result.profile.username}) | ZEVRA`,
    description: `${displayName}’s ZEVRA Member ID Card and ${result.streak.totalContributions} 8-pillar contributions over the last 52 weeks.`,
    robots: isPublicProfile
      ? { index: true, follow: true }
      : { index: false, follow: false },
  };
}

export default async function PublicProfilePage({
  params,
}: PublicProfilePageProps) {
  const { username } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const result = await getPublicBuilderProfile(username, user?.id ?? null);

  if (result.status === 'not_found') {
    notFound();
  }

  return (
    <div className="zd-prof-public-shell">
      <div className="zd-prof-public-aurora" aria-hidden="true" />
      <div className="zd-prof-public-inner">
        <nav className="zd-prof-public-nav" aria-label="ZEVRA Public Profile Navigation">
          <Link href="/" className="zd-prof-brand-link">
            <span className="zd-prof-brand-mark">Z</span>
            <span>ZEVRA</span>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {user ? (
              <Link href="/dashboard/profile" className="zd-prof-btn-glass">
                My Builder Profile
              </Link>
            ) : (
              <Link href="/login" className="zd-prof-btn-gold">
                Sign In to ZEVRA
              </Link>
            )}
          </div>
        </nav>

        {result.status === 'private' ? (
          <div className="zd-prof-gate-card">
            <Lock size={28} color="#f3d699" />
            <h1>Private Builder Profile</h1>
            <p>
              This ZEVRA member has set their Builder Profile to private.
            </p>
            <Link href="/" className="zd-prof-btn-glass" style={{ marginTop: 6 }}>
              Return to ZEVRA
            </Link>
          </div>
        ) : result.status === 'club_only_requires_auth' ? (
          <div className="zd-prof-gate-card">
            <ShieldCheck size={28} color="#93c5fd" />
            <h1>ZEVRA Club-Only Profile</h1>
            <p>
              Sign in with your ZEVRA member account to view this builder’s ID card
              and 52-week proof of work.
            </p>
            <Link href="/login" className="zd-prof-btn-gold" style={{ marginTop: 6 }}>
              Sign In to View
            </Link>
          </div>
        ) : (
          <BuilderProfileWorkspace
            initialProfile={result.profile}
            stats={result.streak}
            isOwner={user?.id === result.profile.id}
            verifiedBadges={result.verifiedBadges}
          />
        )}
      </div>
    </div>
  );
}
