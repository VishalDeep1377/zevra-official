'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Bell, ExternalLink, Link2, Lock, ShieldCheck } from 'lucide-react';
import type { SettingsTab } from '../types';
import { ConnectedAppsTab } from './ConnectedAppsTab';
import { NotificationsTab } from './NotificationsTab';
import { PrivacyDataTab } from './PrivacyDataTab';
import {
  ProfileSecurityTab,
  type SettingsInitialProfile,
} from './ProfileSecurityTab';
import '../settings.css';

interface SettingsHubProps {
  initialProfile: SettingsInitialProfile;
  initialTab: SettingsTab;
}

const TABS: { id: SettingsTab; label: string; shortLabel: string; Icon: typeof ShieldCheck }[] = [
  { id: 'profile', label: 'Profile & Security', shortLabel: 'Security', Icon: ShieldCheck },
  { id: 'integrations', label: 'Connected Apps', shortLabel: 'Apps', Icon: Link2 },
  { id: 'privacy', label: 'Privacy & Data', shortLabel: 'Privacy', Icon: Lock },
  { id: 'notifications', label: 'Notifications', shortLabel: 'Alerts', Icon: Bell },
];

const TAB_TO_SECTION: Record<SettingsTab, string> = {
  profile:       'security',
  integrations:  'integrations',
  privacy:       'privacy',
  notifications: 'notifications',
};

export function SettingsHub({ initialProfile, initialTab }: SettingsHubProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const param = searchParams.get('tab');
    if (
      param === 'profile' ||
      param === 'integrations' ||
      param === 'privacy' ||
      param === 'notifications'
    ) {
      setActiveTab(param);
    }
  }, [searchParams]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const selectTab = (tab: SettingsTab) => {
    setActiveTab(tab);
    router.replace(`/dashboard/settings/${TAB_TO_SECTION[tab]}`, { scroll: false });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = TABS[nextIdx];
      selectTab(targetTab.id);
      document.getElementById(`zd-set-tab-${targetTab.id}`)?.focus();
    }
  };

  return (
    <div className="zd-set-root">
      <header className="zd-set-header">
        <div>
          <p className="zd-set-eyebrow">MY ZEVRA · ACCOUNT</p>
          <h1 className="zd-set-title">Account &amp; Settings</h1>
          <p className="zd-set-sub">
            Manage your ZEVRA security, connected OAuth apps, and privacy controls.
          </p>
        </div>

        <Link href="/dashboard/profile" className="zd-set-btn-glass">
          <span>Open Builder Profile</span>
          <ExternalLink size={14} />
        </Link>
      </header>

      <div className="zd-set-tabs-scroll">
        <div className="zd-set-tabs" role="tablist" aria-label="Settings sections">
          <div
            className={`zd-set-tab-thumb is-${activeTab}`}
            aria-hidden="true"
          />
          {TABS.map(({ id, label, shortLabel, Icon }, idx) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                id={`zd-set-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`zd-set-panel-${id}`}
                tabIndex={selected ? 0 : -1}
                className="zd-set-tab-btn"
                onClick={() => selectTab(id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                <Icon size={14} aria-hidden="true" />
                <span className="zd-set-tab-label-full">{label}</span>
                <span className="zd-set-tab-label-short">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={`zd-set-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`zd-set-tab-${activeTab}`}
      >
        {activeTab === 'profile' ? (
          <ProfileSecurityTab initialProfile={initialProfile} onToast={showToast} />
        ) : activeTab === 'integrations' ? (
          <ConnectedAppsTab onToast={showToast} />
        ) : activeTab === 'notifications' ? (
          <NotificationsTab onToast={showToast} />
        ) : (
          <PrivacyDataTab
            onToast={showToast}
            onJumpToDeleteAccount={() => {
              selectTab('profile');
              setTimeout(() => {
                const el = document.getElementById('zd-set-danger-zone');
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el?.focus();
              }, 80);
            }}
          />
        )}
      </div>

      {toast && (
        <div className="zd-set-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
