import Link from 'next/link';
import type { PillarDefinition } from '@/lib/pillars/registry';
import { PillarIcon } from './PillarIcon';

interface PillarWorkspaceShellProps {
  pillar: PillarDefinition;
  workspaceName?: string;
  children?: React.ReactNode;
}

export default function PillarWorkspaceShell({
  pillar,
  workspaceName = 'My ZEVRA',
  children,
}: PillarWorkspaceShellProps) {
  return (
    <>
      <section
        className="zd-hero-banner zd-glass"
        style={{
          borderColor: `${pillar.accent}44`,
          background: `radial-gradient(ellipse 65% 90% at 90% 10%, ${pillar.accent}24, transparent 60%), linear-gradient(155deg, rgba(255, 255, 255, 0.08) 0%, rgba(13, 18, 32, 0.54) 48%, rgba(7, 10, 20, 0.72) 100%)`,
        }}
      >
        <div>
          <p className="zd-eyebrow" style={{ color: pillar.accent }}>
            Pillar {pillar.number} · {pillar.subtitle}
          </p>
          <h1 className="zd-page-title" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ color: pillar.accent, display: 'inline-flex' }}>
              <PillarIcon pillarKey={pillar.key} size={28} />
            </span>
            <span>{pillar.name}</span>
          </h1>
          <p className="zd-page-sub">{pillar.description}</p>
        </div>

        <div className="zd-badges">
          <span className="zd-pill">Workspace: {workspaceName}</span>
          <Link href="/dashboard" className="zd-pill zd-pill--gold" style={{ textDecoration: 'none' }}>
            All 8 Pillars
          </Link>
        </div>
      </section>

      <section aria-label={`${pillar.name} modules`}>
        <div className="zd-grid-3">
          {pillar.subModules.map((mod) => (
            <article key={mod.title} className="zd-card zd-glass">
              <div className="zd-card__top">
                <span className="zd-card__num" style={{ color: pillar.accent }}>
                  {pillar.number}
                </span>
                <span className="zd-status">{mod.status}</span>
              </div>
              <h2 className="zd-card__title">{mod.title}</h2>
              <p className="zd-card__desc">{mod.description}</p>
            </article>
          ))}
        </div>
      </section>

      {children}
    </>
  );
}
