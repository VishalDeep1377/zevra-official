'use client';

import { useEffect, useState } from 'react';
import SidebarNav from './SidebarNav';
import TopBar from './TopBar';
import CommandPalette from './CommandPalette';
import SpatialBootIntro from './SpatialBootIntro';
import VaultSaveToast from '@/features/vault/components/VaultSaveToast';
import type { DashboardProfile, DashboardWorkspace } from './types';

const SIDEBAR_STORAGE_KEY = 'zevra_sidebar_collapsed';

interface DashboardShellProps {
  profile: DashboardProfile;
  workspace: DashboardWorkspace;
  initialCollapsed?: boolean;
  children: React.ReactNode;
}

export default function DashboardShell({
  profile,
  workspace,
  initialCollapsed = true,
  children,
}: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    try {
      const hasCookie = document.cookie
        .split('; ')
        .some((row) => row.startsWith(`${SIDEBAR_STORAGE_KEY}=`));
      if (!hasCookie) {
        const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
        if (saved === 'false' || saved === 'true') {
          const next = saved === 'true';
          setCollapsed(next);
          document.cookie = `${SIDEBAR_STORAGE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
        document.cookie = `${SIDEBAR_STORAGE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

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
    const onOpenCmd = () => setCmdOpen(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('zevra:open-command', onOpenCmd);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('zevra:open-command', onOpenCmd);
    };
  }, []);

  return (
    <div className={`zd-shell${collapsed ? ' is-collapsed' : ''}`}>
      {/* Living Silk Aurora SVG Canvas for Crystal Liquid Glass Refraction */}
      <div className="zd-aurora-bg" aria-hidden="true">
        <svg
          className="zd-aurora-svg"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="zdSilkGold" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7a5318" stopOpacity="0" />
              <stop offset="32%" stopColor="#d7ad62" stopOpacity="0.85" />
              <stop offset="65%" stopColor="#fff2cc" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#7a5318" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="zdSilkSapphire" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1b46a8" stopOpacity="0" />
              <stop offset="40%" stopColor="#4f8cff" stopOpacity="0.85" />
              <stop offset="75%" stopColor="#82b8ff" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#1b46a8" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="zdCoreFlare" cx="76%" cy="44%" r="42%">
              <stop offset="0%" stopColor="#f3d69b" stopOpacity="0.45" />
              <stop offset="45%" stopColor="#4f8cff" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#03050a" stopOpacity="0" />
            </radialGradient>
            <filter id="zdBlurWide" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="28" />
            </filter>
            <filter id="zdBlurSharp" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
            <filter id="zdBlurSapphire" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="34" />
            </filter>
          </defs>

          <rect width="1440" height="900" fill="url(#zdCoreFlare)" />

          {/* Ribbon 2: Sapphire Blue Silk */}
          <path
            d="M -120 820 C 260 660, 560 470, 920 340 C 1180 245, 1340 160, 1540 80"
            fill="none"
            stroke="url(#zdSilkSapphire)"
            strokeWidth="150"
            strokeLinecap="round"
            opacity="0.5"
            filter="url(#zdBlurSapphire)"
          />

          {/* Ribbon 1: Champagne Gold Silk */}
          <path
            d="M -80 860 C 290 610, 520 340, 880 260 C 1140 202, 1320 110, 1520 10"
            fill="none"
            stroke="url(#zdSilkGold)"
            strokeWidth="120"
            strokeLinecap="round"
            opacity="0.52"
            filter="url(#zdBlurWide)"
          />

          {/* Crisp inner golden silk highlight fold */}
          <path
            d="M -60 850 C 310 595, 535 330, 895 252 C 1150 195, 1330 108, 1515 15"
            fill="none"
            stroke="url(#zdSilkGold)"
            strokeWidth="28"
            strokeLinecap="round"
            opacity="0.65"
            filter="url(#zdBlurSharp)"
          />
        </svg>
        <div className="zd-aurora-grain" />
      </div>

      <SpatialBootIntro />

      {mobileOpen && (
        <div
          className="zd-mobile-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <SidebarNav
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="zd-main-col">
        <TopBar
          profile={profile}
          workspace={workspace}
          menuOpen={menuOpen}
          onToggleMenu={() => setMenuOpen((v) => !v)}
          onCloseMenu={() => setMenuOpen(false)}
          onOpenMobile={() => setMobileOpen(true)}
          onOpenCommand={() => setCmdOpen(true)}
        />

        <main className="zd-content">{children}</main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <VaultSaveToast />
    </div>
  );
}
