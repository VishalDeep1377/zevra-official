'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Command,
  FolderLock,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  Settings,
  User as UserIcon,
  X,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { PILLARS } from '@/lib/pillars/registry';
import { PillarIcon } from './PillarIcon';
import type { DashboardProfile, DashboardWorkspace } from './types';

interface DashboardShellProps {
  profile: DashboardProfile;
  workspace: DashboardWorkspace;
  children: React.ReactNode;
}

export default function DashboardShell({
  profile,
  workspace,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  // Cmd/Ctrl + K shortcut for global 8-pillar switcher
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeTitle = useMemo(() => {
    if (pathname === '/dashboard') return 'MY ZEVRA Hub';
    if (pathname.startsWith('/dashboard/settings')) return 'Account & Settings';
    if (pathname.startsWith('/dashboard/vault')) return 'Knowledge Vault';
    const match = PILLARS.find((p) => pathname.startsWith(p.route));
    return match ? `${match.number} · ${match.name}` : 'MY ZEVRA';
  }, [pathname]);

  const cmdItems = useMemo(() => {
    const all = [
      { label: 'MY ZEVRA Hub', sub: 'Personal overview', href: '/dashboard' },
      ...PILLARS.map((p) => ({
        label: `${p.number} · ${p.name}`,
        sub: p.subtitle,
        href: p.route,
      })),
      { label: 'Knowledge Vault', sub: 'Saved work & files', href: '/dashboard/vault' },
      { label: 'Settings', sub: 'Profile & security', href: '/dashboard/settings' },
    ];
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q)
    );
  }, [cmdQuery]);

  const initial = (profile.full_name || profile.email || 'Z').slice(0, 1).toUpperCase();

  return (
    <div className={`zd-shell${collapsed ? ' is-collapsed' : ''}`}>
      {mobileOpen && (
        <div
          className="zd-mobile-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`zd-sidebar${mobileOpen ? ' is-mobile-open' : ''}`}
        aria-label="ZEVRA 8-Pillar Navigation"
      >
        <div className="zd-sidebar__top">
          <Link
            href="/dashboard"
            className="zd-brand"
            onClick={() => setMobileOpen(false)}
          >
            <SafeImage
              src="/brand/zevra-z-mark.png"
              alt="ZEVRA"
              className="zd-brand__mark"
              fallback={<span className="nav__mark nav__mark--text">Z</span>}
            />
            <span className="zd-brand__text">
              <strong>MY ZEVRA</strong>
              <span>OS Workspace</span>
            </span>
          </Link>

          <button
            type="button"
            className="zd-icon-btn"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <nav className="zd-sidebar__nav">
          <Link
            href="/dashboard"
            title="MY ZEVRA Hub"
            className={`zd-nav-item${pathname === '/dashboard' ? ' is-active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            <span className="zd-nav-icon">
              <LayoutGrid size={18} aria-hidden="true" />
            </span>
            <span className="zd-nav-copy">
              <span className="zd-nav-label">MY ZEVRA</span>
              <span className="zd-nav-sub">Personal Hub</span>
            </span>
          </Link>

          <p className="zd-sidebar__section-label">8 Core Pillars</p>

          {PILLARS.map((pillar) => {
            const isActive = pathname.startsWith(pillar.route);
            return (
              <Link
                key={pillar.key}
                href={pillar.route}
                title={`${pillar.number} ${pillar.name} — ${pillar.subtitle}`}
                className={`zd-nav-item${isActive ? ' is-active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                <span className="zd-nav-num">{pillar.number}</span>
                <span className="zd-nav-icon" style={{ color: isActive ? pillar.accent : undefined }}>
                  <PillarIcon pillarKey={pillar.key} size={17} />
                </span>
                <span className="zd-nav-copy">
                  <span className="zd-nav-label">{pillar.name}</span>
                  <span className="zd-nav-sub">{pillar.subtitle}</span>
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="zd-sidebar__foot">
          <Link
            href="/dashboard/vault"
            title="Knowledge Vault"
            className={`zd-nav-item${pathname.startsWith('/dashboard/vault') ? ' is-active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            <span className="zd-nav-icon">
              <FolderLock size={17} aria-hidden="true" />
            </span>
            <span className="zd-nav-label">Knowledge Vault</span>
          </Link>

          <Link
            href="/dashboard/settings"
            title="Settings"
            className={`zd-nav-item${pathname.startsWith('/dashboard/settings') ? ' is-active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            <span className="zd-nav-icon">
              <Settings size={17} aria-hidden="true" />
            </span>
            <span className="zd-nav-label">Settings</span>
          </Link>
        </div>
      </aside>

      <div className="zd-main-col">
        <header className="zd-topbar">
          <div className="zd-topbar__left">
            <button
              type="button"
              className="zd-icon-btn zd-mobile-menu-btn"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={18} />
            </button>

            <div className="zd-breadcrumb">
              <span>MY ZEVRA</span>
              <span aria-hidden="true">/</span>
              <strong>{activeTitle}</strong>
            </div>
          </div>

          <div className="zd-topbar__right">
            <button
              type="button"
              className="zd-cmd-trigger"
              onClick={() => setCmdOpen(true)}
              aria-label="Quick switch pillars"
            >
              <Search size={14} aria-hidden="true" />
              <span>Jump to pillar...</span>
              <kbd className="zd-kbd">
                <Command size={10} style={{ display: 'inline', verticalAlign: 'middle' }} /> K
              </kbd>
            </button>

            <span className="zd-workspace-pill" title="Active Workspace">
              {workspace.name}
            </span>

            <button type="button" className="zd-icon-btn" aria-label="Notifications">
              <Bell size={16} />
            </button>

            <div className="zd-user-menu">
              <button
                type="button"
                className="zd-user-btn"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="" className="zd-avatar" />
                ) : (
                  <span className="zd-avatar zd-avatar--fallback">{initial}</span>
                )}
                <span>{profile.full_name || profile.username}</span>
              </button>

              {menuOpen && (
                <div className="zd-dropdown" role="menu">
                  <div className="zd-dropdown__meta">
                    <strong>{profile.full_name || profile.username}</strong>
                    <span>{profile.email}</span>
                  </div>
                  <Link
                    href="/dashboard/settings"
                    className="zd-dropdown__item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <UserIcon size={15} />
                    <span>Profile &amp; Settings</span>
                  </Link>
                  <Link
                    href="/dashboard/vault"
                    className="zd-dropdown__item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <FolderLock size={15} />
                    <span>Knowledge Vault</span>
                  </Link>
                  <form action="/auth/signout" method="POST">
                    <button type="submit" className="zd-dropdown__item zd-dropdown__item--danger">
                      <LogOut size={15} />
                      <span>Sign Out</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="zd-content">{children}</main>
      </div>

      {cmdOpen && (
        <div
          className="zd-cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Global Pillar Switcher"
          onClick={() => setCmdOpen(false)}
        >
          <div className="zd-cmd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="zd-cmd-input-row">
              <Search size={16} color="#8a95ad" />
              <input
                type="text"
                autoFocus
                className="zd-cmd-input"
                placeholder="Type a pillar name, number, or tool..."
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
              />
              <button
                type="button"
                className="zd-icon-btn"
                aria-label="Close switcher"
                onClick={() => setCmdOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="zd-cmd-list">
              {cmdItems.map((item) => (
                <button
                  key={item.href}
                  type="button"
                  className="zd-cmd-item"
                  onClick={() => {
                    setCmdOpen(false);
                    setCmdQuery('');
                    router.push(item.href);
                  }}
                >
                  <span>{item.label}</span>
                  <span style={{ fontSize: '0.76rem', color: '#8a95ad' }}>{item.sub}</span>
                </button>
              ))}
              {cmdItems.length === 0 && (
                <p style={{ padding: '16px', fontSize: '0.85rem', color: '#8a95ad' }}>
                  No matching pillars found.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
