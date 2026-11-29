'use client';

import { usePathname } from 'next/navigation';
import {
  ChevronRight,
  Menu,
  Search,
} from 'lucide-react';
import NotificationBell from '@/features/notifications/NotificationBell';
import AccountMenu from '@/features/settings/AccountMenu';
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

  const COMMUNITY_SECTION_LABELS: Record<string, string> = {
    '/dashboard/community/pulse': 'Pulse',
    '/dashboard/community/squads': 'Squads',
    '/dashboard/community/mentors': 'Mentor',
    '/dashboard/community/arena': 'Arena',
    '/dashboard/community/studio': 'Studio',
  };

  const communitySubLabel = Object.entries(COMMUNITY_SECTION_LABELS).find(([route]) =>
    pathname.startsWith(route)
  )?.[1];

  const breadcrumbLabel = (() => {
    if (pathname === '/dashboard') return 'Active Journey';
    if (pathname.startsWith('/dashboard/profile')) return 'Builder Profile';
    if (pathname.startsWith('/dashboard/settings')) return 'Account & Settings';
    if (pathname.startsWith('/dashboard/vault')) return 'Knowledge Vault';
    const match = PILLARS.find((p) => pathname.startsWith(p.route));
    return match ? `${match.number} ${match.name}` : 'Workspace';
  })();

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
          {communitySubLabel ? (
            <>
              <span className="zd-breadcrumb__root">{breadcrumbLabel}</span>
              <ChevronRight size={13} className="zd-breadcrumb__sep" aria-hidden="true" />
              <strong>{communitySubLabel}</strong>
            </>
          ) : (
            <strong>{breadcrumbLabel}</strong>
          )}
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

        <NotificationBell />

        <AccountMenu
          profile={profile}
          menuOpen={menuOpen}
          onToggleMenu={onToggleMenu}
          onCloseMenu={onCloseMenu}
        />
      </div>
    </header>
  );
}
