'use client';

import { useState, useEffect, useRef, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Flame,
  FolderLock,
  GitPullRequest,
  LayoutGrid,
  Settings,
  Trophy,
  Users,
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

/** The 5 Community sub-routes shown in the hover flyout */
const COMMUNITY_ROUTES = [
  { href: '/dashboard/community/pulse',   label: 'Pulse',   sub: 'Showcases, Ship Logs & Q&A',           icon: Flame },
  { href: '/dashboard/community/squads',  label: 'Squads',  sub: 'Collab Board & AI Matchmaker',          icon: Users },
  { href: '/dashboard/community/mentors', label: 'Mentor',  sub: '1:1 Mentors & Code Reviews',            icon: GitPullRequest },
  { href: '/dashboard/community/arena',   label: 'Arena',   sub: 'Hackathons & Skill Badges',             icon: Trophy },
  { href: '/dashboard/community/studio',  label: 'Studio',  sub: 'Career AI, Mock Interviews & Roadmaps', icon: Briefcase },
] as const;

export default function SidebarNav({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarNavProps) {
  const pathname = usePathname();
  const [tooltip, setTooltip] = useState<FloatingTooltipState | null>(null);

  // SSR-safe mounted flag for createPortal (Refinement #3)
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // Community flyout state (desktop only) & mobile accordion state
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const [flyoutPos, setFlyoutPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [mobileCommOpen, setMobileCommOpen] = useState(() => pathname.startsWith('/dashboard/community'));
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);

  const isCompact = collapsed && !mobileOpen;

  // ── Tooltip helpers (compact rail) ──────────────────────────────────────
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

  // ── Community flyout helpers (desktop hover/focus only, never in mobile drawer) ──
  const openFlyout = (triggerEl: HTMLElement) => {
    if (mobileOpen) return;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    const rect = triggerEl.getBoundingClientRect();
    const top = Math.min(
      rect.top - 12,
      window.innerHeight - 320 - 16   // 320 ≈ flyout height estimate
    );
    setFlyoutPos({ top: Math.max(8, top), left: rect.right + 10 });
    setFlyoutOpen(true);
  };

  const scheduleFlyoutClose = () => {
    closeTimerRef.current = setTimeout(() => {
      setFlyoutOpen(false);
    }, 150);
  };

  const cancelFlyoutClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  // Keyboard: close flyout on Escape
  useEffect(() => {
    if (!flyoutOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFlyoutOpen(false);
        (triggerRef.current as HTMLElement | null)?.focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [flyoutOpen]);

  // Click-dismiss for flyout (Refinement #3)
  const handleFlyoutLinkClick = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setFlyoutOpen(false);
    onCloseMobile();
  };

  const isCommunityActive = pathname.startsWith('/dashboard/community');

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
              const isCommunityPillar = pillar.key === 'community';

              if (isCompact) {
                return (
                  <Link
                    key={pillar.key}
                    href={isCommunityPillar ? '/dashboard/community/pulse' : pillar.route}
                    aria-label={`${pillar.number} ${pillar.name} — ${pillar.subtitle}`}
                    className={`zd-dock-tile${isActive ? ' is-active' : ''}`}
                    style={{ '--pillar-accent': pillar.accent } as React.CSSProperties}
                    ref={isCommunityPillar ? (triggerRef as React.RefObject<HTMLAnchorElement>) : undefined}
                    onMouseEnter={(e) => {
                      if (isCommunityPillar) {
                        cancelFlyoutClose();
                        openFlyout(e.currentTarget);
                        hideTooltip();
                      } else {
                        showTooltip(e, `${pillar.number} · ${pillar.name}`, pillar.subtitle, pillar.accent);
                      }
                    }}
                    onMouseLeave={() => {
                      if (isCommunityPillar) scheduleFlyoutClose();
                      else hideTooltip();
                    }}
                    onFocus={(e) => {
                      if (isCommunityPillar) openFlyout(e.currentTarget);
                    }}
                    onBlur={(e) => {
                      if (isCommunityPillar && !e.relatedTarget?.closest?.('.zd-comm-flyout')) {
                        scheduleFlyoutClose();
                      }
                    }}
                  >
                    <span className="zd-dock-tile__dot" aria-hidden="true" />
                    <span className="zd-dock-tile__num">{pillar.number}</span>
                    <span className="zd-dock-tile__icon">
                      <PillarIcon pillarKey={pillar.key} size={15} />
                    </span>
                  </Link>
                );
              }

              // Expanded mode
              if (isCommunityPillar) {
                return (
                  <div key={pillar.key}>
                    {mobileOpen ? (
                      <button
                        type="button"
                        className={`zd-nav-item${isActive ? ' is-active' : ''}`}
                        style={{ '--pillar-accent': pillar.accent, width: '100%', textAlign: 'left', cursor: 'pointer' } as React.CSSProperties}
                        aria-expanded={mobileCommOpen || isCommunityActive}
                        onClick={() => setMobileCommOpen((prev) => !prev)}
                      >
                        <span className="zd-nav-num">{pillar.number}</span>
                        <span className="zd-nav-icon zd-nav-icon--orb" style={{ color: pillar.accent }}>
                          <PillarIcon pillarKey={pillar.key} size={15} />
                        </span>
                        <span className="zd-nav-copy">
                          <span className="zd-nav-label">{pillar.name}</span>
                          <span className="zd-nav-sub">{pillar.subtitle}</span>
                        </span>
                        <ChevronRight
                          size={13}
                          className="zd-nav-chevron"
                          style={{
                            transform: mobileCommOpen || isCommunityActive ? 'rotate(90deg)' : undefined,
                            transition: 'transform 0.18s ease',
                          }}
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <Link
                        href="/dashboard/community/pulse"
                        className={`zd-nav-item${isActive ? ' is-active' : ''}`}
                        style={{ '--pillar-accent': pillar.accent } as React.CSSProperties}
                        ref={triggerRef as React.RefObject<HTMLAnchorElement>}
                        onMouseEnter={(e) => {
                          cancelFlyoutClose();
                          openFlyout(e.currentTarget);
                        }}
                        onMouseLeave={scheduleFlyoutClose}
                        onFocus={(e) => openFlyout(e.currentTarget)}
                        onBlur={(e) => {
                          if (!e.relatedTarget?.closest?.('.zd-comm-flyout')) {
                            scheduleFlyoutClose();
                          }
                        }}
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
                    )}

                    {/* Mobile inline accordion sub-list */}
                    {mobileOpen && (mobileCommOpen || isCommunityActive) && (
                      <div className="zd-nav-sublist">
                        {COMMUNITY_ROUTES.map((r) => {
                          const SubIcon = r.icon;
                          return (
                            <Link
                              key={r.href}
                              href={r.href}
                              className={`zd-nav-subitem${pathname.startsWith(r.href) ? ' is-active' : ''}`}
                              onClick={handleFlyoutLinkClick}
                            >
                              <SubIcon size={13} aria-hidden="true" />
                              <span>{r.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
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

      {/* ── Generic compact-rail tooltip ── */}
      {mounted && tooltip &&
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

      {/* ── Community hover flyout popover (desktop only) ── */}
      {mounted && flyoutOpen && !mobileOpen &&
        createPortal(
          <div
            className="zd-comm-flyout zd-glass"
            role="menu"
            aria-label="08 Community sections"
            style={{
              position: 'fixed',
              top: flyoutPos.top,
              left: flyoutPos.left,
              zIndex: 98,
            }}
            onMouseEnter={cancelFlyoutClose}
            onMouseLeave={scheduleFlyoutClose}
          >
            <p className="zd-comm-flyout__label">08 · Community</p>
            {COMMUNITY_ROUTES.map((r) => {
              const SubIcon = r.icon;
              const isActive = pathname.startsWith(r.href);
              return (
                <Link
                  key={r.href}
                  href={r.href}
                  role="menuitem"
                  className={`zd-comm-flyout__item${isActive ? ' is-active' : ''}`}
                  onClick={handleFlyoutLinkClick}
                >
                  <span className="zd-comm-flyout__icon">
                    <SubIcon size={14} aria-hidden="true" />
                  </span>
                  <span className="zd-comm-flyout__copy">
                    <span className="zd-comm-flyout__title">{r.label}</span>
                    <span className="zd-comm-flyout__sub">{r.sub}</span>
                  </span>
                </Link>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
