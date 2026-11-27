'use client';

import { useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  FolderLock,
  LayoutGrid,
  Settings,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { PILLARS } from '@/lib/pillars/registry';
import { PillarIcon } from './PillarIcon';

interface SidebarNavProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface FloatingTooltipState {
  title: string;
  subtitle: string;
  accent?: string;
  top: number;
  left: number;
}

export default function SidebarNav({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarNavProps) {
  const pathname = usePathname();
  const [tooltip, setTooltip] = useState<FloatingTooltipState | null>(null);

  const isCompact = collapsed && !mobileOpen;

  const showTooltip = (
    e: MouseEvent<HTMLElement>,
    title: string,
    subtitle: string,
    accent?: string
  ) => {
    if (!isCompact) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({
      title,
      subtitle,
      accent,
      top: rect.top + rect.height / 2,
      left: rect.right + 12,
    });
  };

  const hideTooltip = () => setTooltip(null);

  return (
    <>
      <aside
        className={`zd-sidebar zd-glass zd-glass--sheen${isCompact ? ' is-compact' : ''}${mobileOpen ? ' is-mobile-open' : ''}`}
        aria-label="ZEVRA 8-Pillar Navigation"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          e.currentTarget.style.setProperty(
            '--mx',
            `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`
          );
          e.currentTarget.style.setProperty(
            '--my',
            `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`
          );
        }}
      >
        {/* Top Brand Header */}
        <div className="zd-sidebar__top">
          <Link
            href="/dashboard"
            className="zd-brand"
            onClick={onCloseMobile}
            onMouseEnter={(e) => showTooltip(e, 'MY ZEVRA', 'Active Journey Hub')}
            onMouseLeave={hideTooltip}
          >
            <span className="zd-brand__halo">
              <SafeImage
                src="/brand/zevra-z-mark.png"
                alt="ZEVRA"
                className="zd-brand__mark"
                fallback={<span className="nav__mark nav__mark--text">Z</span>}
              />
            </span>
            <span className="zd-brand__text">
              <strong>ZEVRA</strong>
              <span>OS Workspace</span>
            </span>
          </Link>

          {!isCompact && (
            <button
              type="button"
              className="zd-expand-pill"
              aria-label="Collapse slide-door"
              onClick={() => {
                hideTooltip();
                onToggleCollapse();
              }}
            >
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Hero Brand Medallion inside Compact Rail */}
        {isCompact && (
          <div className="zd-rail-medallion">
            <div className="zd-rail-medallion__orb">
              <SafeImage
                src="/brand/zevra-z-mark.png"
                alt="ZEVRA Core"
                className="zd-rail-medallion__img"
                fallback={<span className="nav__mark nav__mark--text">Z</span>}
              />
            </div>
            <span className="zd-rail-medallion__word">ZEVRA</span>
            <span className="zd-rail-medallion__sub">WHERE INTELLIGENCE EVOLVES</span>

            <button
              type="button"
              className="zd-expand-pill zd-expand-pill--wide"
              aria-label="Expand slide-door"
              onClick={() => {
                hideTooltip();
                onToggleCollapse();
              }}
            >
              <span>expand</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>
        )}

        <nav className="zd-sidebar__nav">
          {!isCompact && (
            <>
              <Link
                href="/dashboard"
                className={`zd-nav-hub${pathname === '/dashboard' ? ' is-active' : ''}`}
                onClick={onCloseMobile}
              >
                <span className="zd-nav-icon">
                  <LayoutGrid size={16} aria-hidden="true" />
                </span>
                <span className="zd-nav-copy">
                  <span className="zd-nav-label">MY ZEVRA</span>
                  <span className="zd-nav-sub">Personal Hub</span>
                </span>
              </Link>
              <p className="zd-sidebar__section-label">8 Core Pillars</p>
            </>
          )}

          <div className={isCompact ? 'zd-dock-grid' : 'zd-pillar-list'}>
            {PILLARS.map((pillar) => {
              const isActive = pathname.startsWith(pillar.route);

              if (isCompact) {
                return (
                  <Link
                    key={pillar.key}
                    href={pillar.route}
                    aria-label={`${pillar.number} ${pillar.name} — ${pillar.subtitle}`}
                    className={`zd-dock-tile${isActive ? ' is-active' : ''}`}
                    style={{ '--pillar-accent': pillar.accent } as React.CSSProperties}
                    onMouseEnter={(e) =>
                      showTooltip(e, `${pillar.number} · ${pillar.name}`, pillar.subtitle, pillar.accent)
                    }
                    onMouseLeave={hideTooltip}
                  >
                    <span className="zd-dock-tile__dot" aria-hidden="true" />
                    <span className="zd-dock-tile__num">{pillar.number}</span>
                    <span className="zd-dock-tile__icon">
                      <PillarIcon pillarKey={pillar.key} size={15} />
                    </span>
                  </Link>
                );
              }

              return (
                <Link
                  key={pillar.key}
                  href={pillar.route}
                  className={`zd-nav-item${isActive ? ' is-active' : ''}`}
                  style={{ '--pillar-accent': pillar.accent } as React.CSSProperties}
                  onClick={onCloseMobile}
                >
                  <span className="zd-nav-num">{pillar.number}</span>
                  <span className="zd-nav-icon zd-nav-icon--orb" style={{ color: pillar.accent }}>
                    <PillarIcon pillarKey={pillar.key} size={15} />
                  </span>
                  <span className="zd-nav-copy">
                    <span className="zd-nav-label">{pillar.name}</span>
                    <span className="zd-nav-sub">{pillar.subtitle}</span>
                  </span>
                  <ChevronRight size={13} className="zd-nav-chevron" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="zd-sidebar__foot">
          <Link
            href="/dashboard/vault"
            className={`zd-foot-pill${pathname.startsWith('/dashboard/vault') ? ' is-active' : ''}`}
            onClick={onCloseMobile}
          >
            <FolderLock size={15} aria-hidden="true" />
            <span>Knowledge Vault</span>
          </Link>

          <Link
            href="/dashboard/settings"
            className={`zd-foot-pill${pathname.startsWith('/dashboard/settings') ? ' is-active' : ''}`}
            onClick={onCloseMobile}
          >
            <Settings size={15} aria-hidden="true" />
            <span>Settings</span>
          </Link>
        </div>
      </aside>

      {tooltip &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="zd-floating-tooltip zd-glass"
            role="tooltip"
            style={{
              top: `${tooltip.top}px`,
              left: `${tooltip.left}px`,
            }}
          >
            <strong style={{ color: tooltip.accent || '#f3d69b' }}>{tooltip.title}</strong>
            <span>{tooltip.subtitle}</span>
          </div>,
          document.body
        )}
    </>
  );
}
