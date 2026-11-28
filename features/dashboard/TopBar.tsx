'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  FolderLock,
  IdCard,
  LogOut,
  Menu,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { PILLARS } from '@/lib/pillars/registry';
import type { DashboardProfile, DashboardWorkspace } from './types';

interface TopBarProps {
  profile: DashboardProfile;
  workspace: DashboardWorkspace;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onOpenMobile: () => void;
  onOpenCommand: () => void;
}

export default function TopBar({
  profile,
  workspace,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onOpenMobile,
  onOpenCommand,
}: TopBarProps) {
  const pathname = usePathname();

  const breadcrumbLabel = (() => {
    if (pathname === '/dashboard') return 'Active Journey';
    if (pathname.startsWith('/dashboard/profile')) return 'Builder Profile';
    if (pathname.startsWith('/dashboard/settings')) return 'Account & Settings';
    if (pathname.startsWith('/dashboard/vault')) return 'Knowledge Vault';
    const match = PILLARS.find((p) => pathname.startsWith(p.route));
    return match ? `${match.number} ${match.name}` : 'Workspace';
  })();

  const initial = (profile.full_name || profile.email || 'Z').slice(0, 1).toUpperCase();

  return (
    <header className="zd-topbar zd-glass">
      <div className="zd-topbar__left">
        <button
          type="button"
          className="zd-icon-btn zd-mobile-menu-btn"
          aria-label="Open navigation menu"
          onClick={onOpenMobile}
        >
          <Menu size={18} />
        </button>

        <div className="zd-breadcrumb">
          <span className="zd-breadcrumb__root">MY ZEVRA</span>
          <ChevronRight size={13} className="zd-breadcrumb__sep" aria-hidden="true" />
          <strong>{breadcrumbLabel}</strong>
        </div>
      </div>

      <div className="zd-topbar__center">
        <button
          type="button"
          className="zd-cmd-trigger"
          onClick={onOpenCommand}
          aria-label="Search the web or ZEVRA"
        >
          <Search size={14} aria-hidden="true" />
          <span className="zd-cmd-trigger__text">Search web or ZEVRA...</span>
        </button>
      </div>

      <div className="zd-topbar__right">
        <span className="zd-workspace-pill" title={`Active workspace: ${workspace.name}`}>
          <span className="zd-workspace-pill__dot" aria-hidden="true" />
          <span>{workspace.name}</span>
        </span>

        <button
          type="button"
          className="zd-icon-btn zd-notif-btn"
          aria-label="Open command search & updates"
          title="Quick Search & Updates (⌘K)"
          onClick={onOpenCommand}
        >
          <Bell size={15} />
          <span className="zd-notif-dot" aria-hidden="true" />
        </button>

        <div className="zd-user-menu">
          <button
            type="button"
            className="zd-user-btn"
            aria-expanded={menuOpen}
            onClick={onToggleMenu}
          >
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="" className="zd-avatar" />
            ) : (
              <span className="zd-avatar zd-avatar--fallback">{initial}</span>
            )}
            <span className="zd-user-btn__name">{profile.full_name || profile.username}</span>
            <ChevronDown size={13} className="zd-user-btn__chevron" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="zd-dropdown zd-glass" role="menu">
              <div className="zd-dropdown__meta">
                <strong>{profile.full_name || profile.username}</strong>
                <span>{profile.email}</span>
              </div>
              <Link
                href="/dashboard/profile"
                className={`zd-dropdown__item${pathname.startsWith('/dashboard/profile') ? ' is-active' : ''}`}
                onClick={onCloseMenu}
              >
                <IdCard size={15} />
                <span>Builder Profile</span>
              </Link>
              <Link
                href="/dashboard/settings"
                className={`zd-dropdown__item${pathname.startsWith('/dashboard/settings') ? ' is-active' : ''}`}
                onClick={onCloseMenu}
              >
                <UserIcon size={15} />
                <span>Profile &amp; Settings</span>
              </Link>
              <Link
                href="/dashboard/vault"
                className={`zd-dropdown__item${pathname.startsWith('/dashboard/vault') ? ' is-active' : ''}`}
                onClick={onCloseMenu}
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
  );
}
