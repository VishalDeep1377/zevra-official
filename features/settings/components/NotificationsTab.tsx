'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BellRing, Info, Lock, Send } from 'lucide-react';
import type { NotificationPreferencesState } from '@/features/notifications/types';

interface NotificationsTabProps {
  onToast: (message: string) => void;
}

type EditablePrefKey =
  | 'in_app_enabled'
  | 'tool_completion_enabled'
  | 'announcements_enabled';

export function NotificationsTab({ onToast }: NotificationsTabProps) {
  const [prefs, setPrefs] = useState<NotificationPreferencesState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingKeys, setPendingKeys] = useState<Record<string, boolean>>({});
  const [sendingTest, setSendingTest] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{
    kind: 'ok' | 'info' | 'err';
    text: string;
  } | null>(null);

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/notifications/preferences', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error('Failed to load');
      }
      const data = (await res.json()) as { preferences: NotificationPreferencesState };
      setPrefs(data.preferences);
    } catch {
      setLoadError('Unable to load notification preferences right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPreferences();
  }, [loadPreferences]);

  const handleToggle = async (key: EditablePrefKey) => {
    if (!prefs || pendingKeys[key]) return;
    const prev = prefs;
    const nextValue = !prefs[key];

    setPrefs({ ...prefs, [key]: nextValue });
    setPendingKeys((p) => ({ ...p, [key]: true }));

    try {
      const res = await fetch('/api/notifications/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: nextValue }),
      });

      if (!res.ok) {
        throw new Error('Update failed');
      }

      const data = (await res.json()) as { preferences: NotificationPreferencesState };
      setPrefs(data.preferences);
    } catch {
      setPrefs(prev);
      onToast('Unable to update notification preference. Please try again.');
    } finally {
      setPendingKeys((p) => {
        const copy = { ...p };
        delete copy[key];
        return copy;
      });
    }
  };

  const handleSendTest = async () => {
    if (sendingTest) return;
    setSendingTest(true);
    setTestFeedback(null);

    try {
      const res = await fetch('/api/notifications/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      const data = (await res.json().catch(() => null)) as {
        delivered?: boolean;
        reason?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        const msg = data?.error || 'Unable to send test notification right now.';
        setTestFeedback({ kind: 'err', text: msg });
        onToast(msg);
        return;
      }

      if (data?.delivered === false) {
        const msg =
          data.reason ||
          'Test notification was silenced by your current notification settings.';
        setTestFeedback({ kind: 'info', text: msg });
        onToast(msg);
        return;
      }

      const okMsg = 'Test notification created in your ZEVRA inbox.';
      setTestFeedback({ kind: 'ok', text: okMsg });
      onToast(okMsg);
    } catch {
      const errMsg = 'Unable to send test notification right now.';
      setTestFeedback({ kind: 'err', text: errMsg });
      onToast(errMsg);
    } finally {
      setSendingTest(false);
    }
  };

  if (loading) {
    return (
      <div className="zd-set-stack">
        <article className="zd-set-card">
          <div className="zd-set-skeleton" style={{ height: 22, width: '44%', marginBottom: 14 }} />
          <div className="zd-set-skeleton" style={{ height: 56, marginBottom: 12 }} />
          <div className="zd-set-skeleton" style={{ height: 64, marginBottom: 12 }} />
          <div className="zd-set-skeleton" style={{ height: 64 }} />
        </article>
      </div>
    );
  }

  if (loadError || !prefs) {
    return (
      <article className="zd-set-card">
        <div
          className="zd-set-alert zd-set-alert--err"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span>{loadError || 'Unable to load notification preferences.'}</span>
          <button
            type="button"
            className="zd-set-btn-glass"
            onClick={() => void loadPreferences()}
          >
            Retry
          </button>
        </div>
      </article>
    );
  }

  const masterOff = !prefs.in_app_enabled;

  return (
    <div className="zd-set-stack">
      {!prefs.emailConfigured && (
        <div className="zd-set-notif-banner" role="note">
          <Info size={16} aria-hidden="true" className="zd-set-notif-banner-icon" />
          <p>
            Notifications appear inside ZEVRA only. Email alerts aren&apos;t available yet, so open
            ZEVRA to see security alerts.
          </p>
        </div>
      )}

      <article className="zd-set-card">
        <div className="zd-set-card-head">
          <div>
            <span className="zd-set-eyebrow">IN-APP DELIVERY</span>
            <h2 className="zd-set-card-title">Notification Preferences</h2>
            <p className="zd-set-card-desc">
              Control which in-app alerts appear in your ZEVRA bell and notification center.
            </p>
          </div>
          <Link href="/dashboard/notifications" className="zd-set-btn-glass">
            <BellRing size={14} aria-hidden="true" />
            <span>Open notification center</span>
          </Link>
        </div>

        {/* Master switch */}
        <div className="zd-set-switch-row">
          <div className="zd-set-switch-info">
            <label htmlFor="zd-notif-master" className="zd-set-switch-label">
              In-app alerts
            </label>
            <p className="zd-set-card-desc">
              Master switch for optional in-app notifications. Turning this off silences tool
              completion and announcements while keeping security alerts active.
            </p>
          </div>
          <div className="zd-set-switch-control">
            <span className="zd-set-switch-state-text">
              {prefs.in_app_enabled ? 'On' : 'Off'}
            </span>
            <button
              id="zd-notif-master"
              type="button"
              role="switch"
              aria-checked={prefs.in_app_enabled}
              disabled={Boolean(pendingKeys.in_app_enabled)}
              className={`zd-set-switch${prefs.in_app_enabled ? ' is-on' : ''}`}
              onClick={() => void handleToggle('in_app_enabled')}
            >
              <span className="zd-set-switch-knob" />
            </button>
          </div>
        </div>

        {/* Category 1: Security alerts (locked on) */}
        <div className="zd-set-switch-row">
          <div className="zd-set-switch-info">
            <span className="zd-set-switch-label">Security alerts</span>
            <p className="zd-set-card-desc">
              Critical account and session protection alerts. Example: password updates, new-device
              sign-ins, 2FA changes, and expired connected apps.
            </p>
            <p className="zd-set-notif-lock-note">
              <Lock size={12} aria-hidden="true" />
              <span>Security alerts can&apos;t be turned off.</span>
            </p>
          </div>
          <span
            className="zd-set-notif-lock-badge"
            role="status"
            aria-label="Security alerts are always on and cannot be turned off"
          >
            <Lock size={13} aria-hidden="true" />
            <span>Locked On</span>
          </span>
        </div>

        {/* Category 2: Tool completion */}
        <div className={`zd-set-switch-row${masterOff ? ' is-muted' : ''}`}>
          <div className="zd-set-switch-info">
            <label htmlFor="zd-notif-tools" className="zd-set-switch-label">
              Tool completion
            </label>
            <p className="zd-set-card-desc">
              Updates when long-running workspace jobs finish or fail. Example: PDF indexing
              failures, completed task plans, or 7-agent discovery runs.
            </p>
            {masterOff && (
              <p className="zd-set-notif-muted-note">
                Muted while In-app alerts is off (your preference stays saved).
              </p>
            )}
          </div>
          <div className="zd-set-switch-control">
            <span className="zd-set-switch-state-text">
              {prefs.tool_completion_enabled ? 'On' : 'Off'}
            </span>
            <button
              id="zd-notif-tools"
              type="button"
              role="switch"
              aria-checked={prefs.tool_completion_enabled}
              disabled={Boolean(pendingKeys.tool_completion_enabled)}
              className={`zd-set-switch${prefs.tool_completion_enabled ? ' is-on' : ''}`}
              onClick={() => void handleToggle('tool_completion_enabled')}
            >
              <span className="zd-set-switch-knob" />
            </button>
          </div>
        </div>

        {/* Category 3: Product announcements */}
        <div className={`zd-set-switch-row${masterOff ? ' is-muted' : ''}`}>
          <div className="zd-set-switch-info">
            <label htmlFor="zd-notif-announcements" className="zd-set-switch-label">
              Product announcements
            </label>
            <p className="zd-set-card-desc">
              Occasional release notes and workspace updates from ZEVRA. Example: new Intelligence
              tools or security capabilities.
            </p>
            {masterOff && (
              <p className="zd-set-notif-muted-note">
                Muted while In-app alerts is off (your preference stays saved).
              </p>
            )}
          </div>
          <div className="zd-set-switch-control">
            <span className="zd-set-switch-state-text">
              {prefs.announcements_enabled ? 'On' : 'Off'}
            </span>
            <button
              id="zd-notif-announcements"
              type="button"
              role="switch"
              aria-checked={prefs.announcements_enabled}
              disabled={Boolean(pendingKeys.announcements_enabled)}
              className={`zd-set-switch${prefs.announcements_enabled ? ' is-on' : ''}`}
              onClick={() => void handleToggle('announcements_enabled')}
            >
              <span className="zd-set-switch-knob" />
            </button>
          </div>
        </div>
      </article>

      {/* Test Notification */}
      <article className="zd-set-card">
        <div className="zd-set-card-head">
          <div>
            <span className="zd-set-eyebrow">DIAGNOSTICS</span>
            <h2 className="zd-set-card-title">Test In-App Delivery</h2>
            <p className="zd-set-card-desc">
              Send a sample info notification to verify your current delivery preferences.
            </p>
          </div>
          <button
            type="button"
            className="zd-set-btn-gold"
            disabled={sendingTest}
            onClick={() => void handleSendTest()}
          >
            <Send size={14} aria-hidden="true" />
            <span>{sendingTest ? 'Sending…' : 'Send me a test notification'}</span>
          </button>
        </div>

        {testFeedback && (
          <div
            className={`zd-set-alert ${
              testFeedback.kind === 'err'
                ? 'zd-set-alert--err'
                : testFeedback.kind === 'ok'
                  ? 'zd-set-alert--ok'
                  : 'zd-set-alert--info'
            }`}
            role="status"
          >
            {testFeedback.text}
          </div>
        )}
      </article>
    </div>
  );
}
