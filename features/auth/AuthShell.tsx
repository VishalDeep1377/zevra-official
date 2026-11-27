'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import SafeImage from '@/components/SafeImage';
import { PILLARS } from '@/lib/pillars/registry';

export default function AuthShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // /login and /signup render their own full-viewport interactive LampLoginRig stage
  if (pathname === '/login' || pathname === '/signup') {
    return <>{children}</>;
  }

  return (
    <div className="za-shell">
      <aside className="za-aside" aria-label="ZEVRA Ecosystem Overview">
        <Link href="/" className="za-brand">
          <SafeImage
            src="/brand/zevra-z-mark.png"
            alt="ZEVRA"
            className="za-brand__mark"
            fallback={<span className="nav__mark nav__mark--text">Z</span>}
          />
          <span className="za-brand__name">ZEVRA</span>
        </Link>

        <div className="za-aside__body">
          <p className="za-eyebrow">Where Intelligence Evolves</p>
          <h1 className="za-aside__title">
            One connected space to think, learn, create, and build.
          </h1>
          <p className="za-aside__lead">
            Sign in once to unlock all 8 ZEVRA pillars inside your shared MY ZEVRA workspace.
          </p>

          <div className="za-pillar-chips">
            {PILLARS.map((pillar) => (
              <div key={pillar.key} className="za-pillar-chip">
                <span>{pillar.number}</span>
                <span>{pillar.name}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="za-aside__foot">
          ZEVRA AI &amp; Software Development Ecosystem · Protected by PKCE &amp; RLS
        </p>
      </aside>

      <main className="za-main">
        <Link href="/" className="za-brand za-mobile-brand">
          <SafeImage
            src="/brand/zevra-z-mark.png"
            alt="ZEVRA"
            className="za-brand__mark"
            fallback={<span className="nav__mark nav__mark--text">Z</span>}
          />
          <span className="za-brand__name">ZEVRA</span>
        </Link>
        {children}
      </main>
    </div>
  );
}
