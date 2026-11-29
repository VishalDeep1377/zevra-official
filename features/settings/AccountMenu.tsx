'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  FolderLock,
  IdCard,
  LogOut,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { DashboardProfile } from '@/features/dashboard/types';
import './account-menu.css';

interface AccountMenuProps {
  profile: DashboardProfile;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
}

// Upgrade/pricing and help/contact routes do not exist in ZEVRA yet.
// Keep explicit null constants so Group 2 and Get help remain omitted until routes exist.
const UPGRADE_ROUTE: string | null = null;
const HELP_ROUTE: string | null = null;

function formatPlanTier(tier: DashboardProfile['plan_tier'] | undefined): string {
  if (tier === 'pro') return 'Pro';
  if (tier === 'enterprise') return 'Enterprise';
  return 'Free';
}

function getFirstName(profile: DashboardProfile): string {
  const raw = (profile.full_name || profile.username || profile.email || 'Member').trim();
  const first = raw.split(/\s+/)[0];
  return first || 'Member';
}

export default function AccountMenu({
  profile,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
}: AccountMenuProps) {
  const router = useRouter();
  const pathname = usePathname();
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const learnMoreRef = useRef<HTMLButtonElement>(null);
  const submenuRef = useRef<HTMLDivElement>(null);
  const settingsSubmenuBtnRef = useRef<HTMLButtonElement>(null);
  const settingsSubmenuRef = useRef<HTMLDivElement>(null);
  const vaultSubmenuBtnRef = useRef<HTMLButtonElement>(null);
  const vaultSubmenuRef = useRef<HTMLDivElement>(null);

  const [submenuOpen, setSubmenuOpen] = useState(false);
  const [settingsSubmenuOpen, setSettingsSubmenuOpen] = useState(false);
  const [vaultSubmenuOpen, setVaultSubmenuOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const onCloseMenuRef = useRef(onCloseMenu);
  onCloseMenuRef.current = onCloseMenu;
  const prevPathnameRef = useRef(pathname);

  const firstName = useMemo(() => getFirstName(profile), [profile]);
  const planLabel = useMemo(() => formatPlanTier(profile.plan_tier), [profile.plan_tier]);
  const initial = useMemo(
    () => (profile.full_name || profile.username || profile.email || 'Z').slice(0, 1).toUpperCase(),
    [profile.full_name, profile.username, profile.email]
  );

  const showUpgrade = profile.plan_tier === 'free' && UPGRADE_ROUTE !== null;
  const showHelp = HELP_ROUTE !== null;

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent));
    }
  }, []);

  const closeAll = useCallback((restoreFocus = false) => {
    setSubmenuOpen(false);
    setSettingsSubmenuOpen(false);
    setVaultSubmenuOpen(false);
    onCloseMenuRef.current();
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  // Close menu only when pathname actually changes
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      setSubmenuOpen(false);
      onCloseMenuRef.current();
    }
  }, [pathname]);

  // Reset submenu whenever main menu closes
  useEffect(() => {
    if (!menuOpen) {
      setSubmenuOpen(false);
      setSettingsSubmenuOpen(false);
      setVaultSubmenuOpen(false);
    }
  }, [menuOpen]);

  // Outside click handler
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        closeAll(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [menuOpen, closeAll]);

  // Global dashboard shortcut: Ctrl/Cmd + Shift + , -> /dashboard/settings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !e.shiftKey) return;
      if (e.key !== ',' && e.key !== '<' && e.code !== 'Comma') return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }

      e.preventDefault();
      closeAll(false);
      router.push('/dashboard/settings');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeAll, router]);

  // Focus first item when menu opens
  useEffect(() => {
    if (!menuOpen) return;
    const timer = requestAnimationFrame(() => {
      const firstItem = popoverRef.current?.querySelector<HTMLElement>(
        ':scope > .zd-menu-group > [role="menuitem"], :scope > .zd-menu-group > .zd-menu-subwrap > [role="menuitem"]'
      );
      firstItem?.focus();
    });
    return () => cancelAnimationFrame(timer);
  }, [menuOpen]);

  const getTopLevelItems = (): HTMLElement[] => {
    if (!popoverRef.current) return [];
    const items: HTMLElement[] = [];
    const groups = popoverRef.current.querySelectorAll<HTMLElement>(':scope > .zd-menu-group');
    groups.forEach((group) => {
      group.childNodes.forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (node.getAttribute('role') === 'menuitem') {
          items.push(node);
        } else if (node.classList.contains('zd-menu-subwrap')) {
          const btn = node.querySelector<HTMLElement>(':scope > [role="menuitem"]');
          if (btn) items.push(btn);
        } else if (node.tagName === 'FORM') {
          const btn = node.querySelector<HTMLElement>('[role="menuitem"]');
          if (btn) items.push(btn);
        }
      });
    });
    return items;
  };

  const getSubmenuItems = (): HTMLElement[] => {
    if (!submenuRef.current) return [];
    return Array.from(submenuRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]'));
  };

  const handlePopoverKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeAll(true);
      return;
    }

    if (e.key === 'Tab') {
      closeAll(false);
      return;
    }

    const activeEl = document.activeElement as HTMLElement | null;
    const inSubmenu = Boolean(activeEl && submenuRef.current?.contains(activeEl));

    if (inSubmenu) {
      const subItems = getSubmenuItems();
      const idx = subItems.indexOf(activeEl!);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        subItems[(idx + 1) % subItems.length]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        subItems[(idx - 1 + subItems.length) % subItems.length]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        subItems[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        subItems[subItems.length - 1]?.focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSubmenuOpen(false);
        learnMoreRef.current?.focus();
      }
      return;
    }

    const items = getTopLevelItems();
    if (items.length === 0) return;
    const idx = activeEl ? items.indexOf(activeEl) : -1;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === 'ArrowRight' && activeEl === learnMoreRef.current) {
      e.preventDefault();
      setSubmenuOpen(true);
      requestAnimationFrame(() => {
        getSubmenuItems()[0]?.focus();
      });
    } else if (e.key === 'ArrowLeft' && submenuOpen) {
      e.preventDefault();
      setSubmenuOpen(false);
      learnMoreRef.current?.focus();
    }
  };

  return (
    <div className="zd-menu-wrap" ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        className="zd-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`Account menu for ${firstName}`}
        onClick={onToggleMenu}
      >
        {profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar_url} alt="" className="zd-menu-avatar" />
        ) : (
          <span className="zd-menu-avatar zd-menu-avatar--fallback" aria-hidden="true">
            {initial}
          </span>
        )}
        <span className="zd-menu-trigger-meta">
          <span className="zd-menu-trigger-name">{firstName}</span>
          <span className="zd-menu-trigger-tier">· {planLabel}</span>
        </span>
        <ChevronDown
          size={13}
          strokeWidth={1.75}
          className={`zd-menu-chevron${menuOpen ? ' is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {menuOpen && (
        <div
          ref={popoverRef}
          className="zd-menu-popover zd-glass"
          role="menu"
          aria-label="Account menu"
          onKeyDown={handlePopoverKeyDown}
        >
          <div className="zd-menu-header">
            {profile.email ? (
              <span className="zd-menu-email" title={profile.email}>
                {profile.email}
              </span>
            ) : (
              <div className="zd-menu-skeleton" aria-hidden="true" />
            )}
          </div>

          <div className="zd-menu-group" role="none">
            {/* Settings — with side-hover submenu (desktop) & animated tap-accordion (mobile) */}
            <div
              className="zd-menu-subwrap"
              role="none"
              onMouseLeave={() => setSettingsSubmenuOpen(false)}
            >
              <button
                ref={settingsSubmenuBtnRef}
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={settingsSubmenuOpen}
                className={`zd-menu-item${pathname.startsWith('/dashboard/settings') ? ' is-active' : ''}`}
                onMouseEnter={() => {
                  if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                    setSettingsSubmenuOpen(true);
                    setVaultSubmenuOpen(false);
                    setSubmenuOpen(false);
                  }
                }}
                onClick={() => {
                  if (typeof window !== 'undefined' && window.matchMedia('(max-width: 640px), (hover: none)').matches) {
                    setSettingsSubmenuOpen((v) => !v);
                    setVaultSubmenuOpen(false);
                    setSubmenuOpen(false);
                  } else {
                    router.push('/dashboard/settings');
                    closeAll(false);
                  }
                }}
              >
                <span className="zd-menu-item-main">
                  <Settings size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span>Settings</span>
                </span>
                <span className="zd-menu-hint" aria-hidden="true">
                  {isMac ? '⌘⇧,' : 'Ctrl+Shift+,'}
                </span>
                <ChevronRight
                  size={14}
                  strokeWidth={1.75}
                  className={`zd-menu-subchevron${settingsSubmenuOpen ? ' is-open' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {settingsSubmenuOpen && (
                <div
                  ref={settingsSubmenuRef}
                  className="zd-menu-submenu zd-glass"
                  role="menu"
                  aria-label="Settings sections"
                >
                  {[
                    { href: '/dashboard/settings',               label: 'All Settings' },
                    { href: '/dashboard/settings/security',      label: 'Profile & Security' },
                    { href: '/dashboard/settings/integrations',  label: 'Connected Apps' },
                    { href: '/dashboard/settings/privacy',       label: 'Privacy & Data' },
                    { href: '/dashboard/settings/notifications', label: 'Notifications' },
                  ].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      className={`zd-menu-item${(item.href === '/dashboard/settings' ? pathname === item.href : pathname.startsWith(item.href)) ? ' is-active' : ''}`}
                      onClick={() => closeAll(false)}
                    >
                      <span className="zd-menu-item-main">
                        <span>{item.label}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <Link
              href="/dashboard/profile"
              role="menuitem"
              className={`zd-menu-item${pathname.startsWith('/dashboard/profile') ? ' is-active' : ''}`}
              onClick={() => closeAll(false)}
            >
              <span className="zd-menu-item-main">
                <IdCard size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>Builder Profile</span>
              </span>
            </Link>

            {/* Knowledge Vault — with side-hover submenu (desktop) & animated tap-accordion (mobile) */}
            <div
              className="zd-menu-subwrap"
              role="none"
              onMouseLeave={() => setVaultSubmenuOpen(false)}
            >
              <button
                ref={vaultSubmenuBtnRef}
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={vaultSubmenuOpen}
                className={`zd-menu-item${pathname.startsWith('/dashboard/vault') ? ' is-active' : ''}`}
                onMouseEnter={() => {
                  if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                    setVaultSubmenuOpen(true);
                    setSettingsSubmenuOpen(false);
                    setSubmenuOpen(false);
                  }
                }}
                onClick={() => {
                  if (typeof window !== 'undefined' && window.matchMedia('(max-width: 640px), (hover: none)').matches) {
                    setVaultSubmenuOpen((v) => !v);
                    setSettingsSubmenuOpen(false);
                    setSubmenuOpen(false);
                  } else {
                    router.push('/dashboard/vault');
                    closeAll(false);
                  }
                }}
              >
                <span className="zd-menu-item-main">
                  <FolderLock size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span>Knowledge Vault</span>
                </span>
                <ChevronRight
                  size={14}
                  strokeWidth={1.75}
                  className={`zd-menu-subchevron${vaultSubmenuOpen ? ' is-open' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {vaultSubmenuOpen && (
                <div
                  ref={vaultSubmenuRef}
                  className="zd-menu-submenu zd-glass"
                  role="menu"
                  aria-label="Knowledge Vault pillars"
                >
                  {[
                    { href: '/dashboard/vault',               label: 'All Storage' },
                    { href: '/dashboard/vault/intelligence',  label: '01 · Intelligence' },
                    { href: '/dashboard/vault/discovery',     label: '02 · Discovery' },
                    { href: '/dashboard/vault/learning',      label: '03 · Learning' },
                    { href: '/dashboard/vault/development',   label: '04 · Development' },
                    { href: '/dashboard/vault/creativity',    label: '05 · Creativity' },
                    { href: '/dashboard/vault/research',      label: '06 · Research' },
                    { href: '/dashboard/vault/automation',    label: '07 · Automation' },
                    { href: '/dashboard/vault/community',     label: '08 · Community' },
                  ].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      className={`zd-menu-item${(item.href === '/dashboard/vault' ? pathname === item.href : pathname.startsWith(item.href)) ? ' is-active' : ''}`}
                      onClick={() => closeAll(false)}
                    >
                      <span className="zd-menu-item-main">
                        <span>{item.label}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {showHelp && HELP_ROUTE && (
              <Link
                href={HELP_ROUTE}
                role="menuitem"
                className="zd-menu-item"
                onClick={() => closeAll(false)}
              >
                <span className="zd-menu-item-main">
                  <span>Get help</span>
                </span>
              </Link>
            )}

            <div
              className="zd-menu-subwrap"
              role="none"
              onMouseLeave={() => setSubmenuOpen(false)}
            >
              <button
                ref={learnMoreRef}
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={submenuOpen}
                className="zd-menu-item"
                onMouseEnter={() => {
                  if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                    setSubmenuOpen(true);
                    setSettingsSubmenuOpen(false);
                    setVaultSubmenuOpen(false);
                  }
                }}
                onClick={() => setSubmenuOpen((v) => !v)}
              >
                <span className="zd-menu-item-main">
                  <BookOpen size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span>Learn more</span>
                </span>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className={`zd-menu-subchevron${submenuOpen ? ' is-open' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {submenuOpen && (
                <div
                  ref={submenuRef}
                  className="zd-menu-submenu zd-glass"
                  role="menu"
                  aria-label="Learn more"
                >
                  <Link
                    href="/privacy"
                    role="menuitem"
                    className="zd-menu-item"
                    onClick={() => closeAll(false)}
                  >
                    <span className="zd-menu-item-main">
                      <span>Privacy Policy</span>
                    </span>
                  </Link>
                  <Link
                    href="/dashboard/settings?tab=privacy"
                    role="menuitem"
                    className="zd-menu-item"
                    onClick={() => closeAll(false)}
                  >
                    <span className="zd-menu-item-main">
                      <span>Data &amp; Retention</span>
                    </span>
                  </Link>
                  <Link
                    href="/dashboard/settings?tab=profile"
                    role="menuitem"
                    className="zd-menu-item"
                    onClick={() => closeAll(false)}
                  >
                    <span className="zd-menu-item-main">
                      <span>Account Security</span>
                    </span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {showUpgrade && UPGRADE_ROUTE && (
            <>
              <hr className="zd-menu-divider" />
              <div className="zd-menu-group" role="none">
                <Link
                  href={UPGRADE_ROUTE}
                  role="menuitem"
                  className="zd-menu-item"
                  onClick={() => closeAll(false)}
                >
                  <span className="zd-menu-item-main">
                    <Sparkles size={20} strokeWidth={1.75} aria-hidden="true" />
                    <span>Upgrade plan</span>
                  </span>
                </Link>
              </div>
            </>
          )}

          <hr className="zd-menu-divider" />

          <div className="zd-menu-group" role="none">
            <form action="/auth/signout" method="POST">
              <button
                type="submit"
                role="menuitem"
                className="zd-menu-item zd-menu-item--danger"
              >
                <span className="zd-menu-item-main">
                  <LogOut size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span>Sign Out</span>
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
