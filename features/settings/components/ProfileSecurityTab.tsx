'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { CurrentSessionSummary, LoginActivityItem } from '../types';
import { DeleteAccountModal } from './DeleteAccountModal';
import { TotpEnrollModal, type TotpModalMode } from './TotpEnrollModal';

export interface SettingsInitialProfile {
  full_name: string;
  username: string;
  email: string;
  avatar_url: string | null;
  role: string;
  plan_tier: string;
  member_number: number | null;
  department: string | null;
  graduation_year: number | null;
  availability_status: string;
  profile_visibility: string;
  social_links: Record<string, string | undefined>;
}

interface ProfileSecurityTabProps {
  initialProfile: SettingsInitialProfile;
  onToast: (msg: string) => void;
}

const EVENT_LABELS: Record<LoginActivityItem['event_type'], string> = {
  sign_in: 'Signed in',
  session_refresh: 'Session refreshed',
  password_changed: 'Password updated',
  email_change_requested: 'Email change requested',
  mfa_enrolled: '2FA enabled',
  mfa_removed: '2FA disabled',
  sign_out_all: 'Signed out all devices',
};

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function ProfileSecurityTab({ initialProfile, onToast }: ProfileSecurityTabProps) {
  const [profile, setProfile] = useState<SettingsInitialProfile>(initialProfile);
  const [displayName, setDisplayName] = useState(initialProfile.full_name);
  const [savingName, setSavingName] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [identityError, setIdentityError] = useState('');

  // Email & Password
  const [newEmail, setNewEmail] = useState('');
  const [pendingEmailNotice, setPendingEmailNotice] = useState('');
  const [emailError, setEmailError] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  // Activity & Session
  const [loadingActivity, setLoadingActivity] = useState(true);
  const [sessionInfo, setSessionInfo] = useState<CurrentSessionSummary | null>(null);
  const [activity, setActivity] = useState<LoginActivityItem[]>([]);
  const [signingOut, setSigningOut] = useState(false);
  const [confirmSignOutAll, setConfirmSignOutAll] = useState(false);

  // Modals & AAL2 step-up retry
  const [totpModal, setTotpModal] = useState<{ open: boolean; mode: TotpModalMode }>({
    open: false,
    mode: 'enroll',
  });
  const pendingRetryRef = useRef<(() => Promise<void>) | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const signOutModalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!confirmSignOutAll) return;
    const prev = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      signOutModalRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus();
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setConfirmSignOutAll(false);
        return;
      }
      if (e.key === 'Tab' && signOutModalRef.current) {
        const btns = signOutModalRef.current.querySelectorAll<HTMLElement>('button:not([disabled])');
        if (btns.length === 0) return;
        const first = btns[0];
        const last = btns[btns.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [confirmSignOutAll]);

  const loadActivity = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const res = await fetch('/api/settings/security/activity');
      if (res.ok) {
        const json = (await res.json()) as {
          currentSession: CurrentSessionSummary;
          activity: LoginActivityItem[];
        };
        setSessionInfo(json.currentSession);
        setActivity(json.activity ?? []);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingActivity(false);
    }
  }, []);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setIdentityError('');
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      setIdentityError('Display name must be at least 2 characters.');
      return;
    }

    setSavingName(true);
    try {
      // Fetch live profile first so we never send stale page-load fields
      const currentRes = await fetch('/api/profile');
      const currentJson = (await currentRes.json().catch(() => ({}))) as {
        profile?: {
          username?: string;
          department?: string | null;
          graduation_year?: number | null;
          availability_status?: string;
          profile_visibility?: string;
          social_links?: Record<string, string | undefined>;
        };
      };
      const live = currentJson.profile;
      if (!currentRes.ok || !live) {
        setIdentityError('Unable to load current profile before saving.');
        return;
      }

      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: trimmed,
          username: live.username ?? profile.username,
          department: live.department ?? null,
          graduation_year: live.graduation_year ?? null,
          availability_status: live.availability_status ?? profile.availability_status,
          profile_visibility: live.profile_visibility ?? profile.profile_visibility,
          social_links: live.social_links ?? {},
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setIdentityError(json.error || 'Unable to update display name.');
        return;
      }
      setProfile((p) => ({ ...p, full_name: trimmed }));
      onToast('Display name updated.');
    } catch {
      setIdentityError('Network error saving display name.');
    } finally {
      setSavingName(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIdentityError('');
    if (file.size > 2 * 1024 * 1024) {
      setIdentityError('Avatar must be 2 MB or smaller.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await fetch('/api/profile/avatar', { method: 'POST', body: fd });
      const json = (await res.json().catch(() => ({}))) as {
        avatarUrl?: string;
        error?: string;
      };
      if (!res.ok || !json.avatarUrl) {
        setIdentityError(json.error || 'Unable to upload avatar.');
        return;
      }
      setProfile((p) => ({ ...p, avatar_url: json.avatarUrl ?? null }));
      onToast('Profile photo updated.');
    } catch {
      setIdentityError('Network error uploading avatar.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setPendingEmailNotice('');
    setSavingEmail(true);
    try {
      const res = await fetch('/api/settings/security/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newEmail.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        pendingEmail?: string;
        error?: string;
      };
      if (!res.ok) {
        setEmailError(json.error || 'Unable to request email change.');
        return;
      }
      setPendingEmailNotice(
        `Verification link sent to ${json.pendingEmail || newEmail.trim()}. Confirm it from your inbox to switch your email.`
      );
      setNewEmail('');
      onToast('Email verification sent.');
      void loadActivity();
    } catch {
      setEmailError('Network error requesting email change.');
    } finally {
      setSavingEmail(false);
    }
  };

  const submitPasswordUpdate = async (allowStepUpRetry: boolean) => {
    setPwError('');
    if (newPassword.length < 8) {
      setPwError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }

    setSavingPw(true);
    try {
      const res = await fetch('/api/settings/security/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
      };

      if (res.status === 403 && json.code === 'AAL2_REQUIRED' && allowStepUpRetry) {
        setSavingPw(false);
        pendingRetryRef.current = () => submitPasswordUpdate(false);
        setTotpModal({ open: true, mode: 'challenge' });
        return;
      }

      if (!res.ok) {
        setPwError(json.error || 'Unable to update password.');
        return;
      }

      setNewPassword('');
      setConfirmPassword('');
      onToast('Password updated.');
      void loadActivity();
    } catch {
      setPwError('Network error updating password.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleSessionAction = async (action: 'sign_out_current' | 'sign_out_all') => {
    setSigningOut(true);
    try {
      const res = await fetch('/api/settings/security/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json().catch(() => ({}))) as { redirectTo?: string };
      window.location.href = json.redirectTo || '/login';
    } catch {
      setSigningOut(false);
    }
  };

  const memberCode = `ZVR-${String(profile.member_number || 1).padStart(4, '0')}`;
  const initials = (profile.full_name || profile.username || 'Z').slice(0, 2).toUpperCase();
  const hasPasswordIdentity = sessionInfo?.hasPasswordIdentity ?? true;

  return (
    <div className="zd-set-stack">
      {/* Row 1: Identity + Access Tier */}
      <div className="zd-set-grid-2">
        <article className="zd-set-card">
          <span className="zd-set-eyebrow">IDENTITY</span>
          <div className="zd-set-identity-row">
            <div className="zd-set-avatar-ring">
              <div className="zd-set-avatar-inner">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt={profile.full_name} />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.98rem' }}>
                @{profile.username}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{profile.email}</div>
            </div>
            <label className="zd-set-btn-glass" style={{ cursor: 'pointer' }}>
              {uploadingAvatar ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              <span>{uploadingAvatar ? 'Uploading…' : 'Photo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarChange}
                disabled={uploadingAvatar}
                hidden
              />
            </label>
          </div>

          {identityError && <div className="zd-set-alert zd-set-alert--err">{identityError}</div>}

          <form className="zd-set-form-row" onSubmit={handleSaveName}>
            <div className="zd-set-field">
              <label htmlFor="zd-set-display-name">Display Name</label>
              <input
                id="zd-set-display-name"
                className="zd-set-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                minLength={2}
                maxLength={60}
                required
              />
            </div>
            <button type="submit" className="zd-set-btn-gold" disabled={savingName}>
              {savingName ? 'Saving…' : 'Save Name'}
            </button>
          </form>
        </article>

        <article className="zd-set-card">
          <span className="zd-set-eyebrow">ACCESS TIER</span>
          <div className="zd-set-meta-pills">
            <span className="zd-set-badge zd-set-badge--gold">
              {profile.plan_tier.toUpperCase()} · {profile.role.toUpperCase()}
            </span>
            <span className="zd-set-badge zd-set-badge--mono">{memberCode}</span>
          </div>
          <p className="zd-set-card-desc">
            Protected at DB layer via RLS and immutable triggers. Role, plan tier, and
            member number are read-only.
          </p>
        </article>
      </div>

      {/* Row 2: Email & Password + Two-Factor Auth */}
      <div className="zd-set-grid-2">
        <article className="zd-set-card">
          <span className="zd-set-eyebrow">EMAIL &amp; PASSWORD</span>
          <h2 className="zd-set-card-title">
            {hasPasswordIdentity ? 'Update Email or Password' : 'Email & Set Password'}
          </h2>

          {emailError && <div className="zd-set-alert zd-set-alert--err">{emailError}</div>}
          {pendingEmailNotice && (
            <div className="zd-set-alert zd-set-alert--ok">{pendingEmailNotice}</div>
          )}

          <form className="zd-set-form-row" onSubmit={handleEmailChange}>
            <div className="zd-set-field">
              <label htmlFor="zd-set-new-email">New Email Address</label>
              <input
                id="zd-set-new-email"
                type="email"
                className="zd-set-input"
                placeholder="new-email@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="zd-set-btn-glass" disabled={savingEmail}>
              <Mail size={14} />
              <span>{savingEmail ? 'Sending…' : 'Change Email'}</span>
            </button>
          </form>

          {pwError && <div className="zd-set-alert zd-set-alert--err">{pwError}</div>}

          <form
            className="zd-set-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submitPasswordUpdate(true);
            }}
          >
            <div className="zd-set-form-row">
              <div className="zd-set-field">
                <label htmlFor="zd-set-new-pw">
                  {hasPasswordIdentity ? 'New Password (min 8 chars)' : 'Set Password (min 8 chars)'}
                </label>
                <div className="zd-set-input-wrap">
                  <input
                    id="zd-set-new-pw"
                    type={showPw ? 'text' : 'password'}
                    className="zd-set-input has-icon-right"
                    minLength={8}
                    maxLength={128}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="zd-set-input-icon-btn"
                    onClick={() => setShowPw((p) => !p)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="zd-set-field">
                <label htmlFor="zd-set-confirm-pw">Confirm Password</label>
                <input
                  id="zd-set-confirm-pw"
                  type={showPw ? 'text' : 'password'}
                  className="zd-set-input"
                  minLength={8}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <button type="submit" className="zd-set-btn-gold" disabled={savingPw}>
                <KeyRound size={14} />
                <span>
                  {savingPw
                    ? 'Updating…'
                    : hasPasswordIdentity
                      ? 'Update Password'
                      : 'Set Password'}
                </span>
              </button>
            </div>
          </form>
        </article>

        <article className="zd-set-card">
          <div className="zd-set-card-head">
            <div>
              <span className="zd-set-eyebrow">TWO-FACTOR AUTH</span>
              <h2 className="zd-set-card-title">Authenticator App (TOTP)</h2>
            </div>
            {loadingActivity ? (
              <div className="zd-set-skeleton" style={{ width: 92, height: 26 }} />
            ) : (
              <span
                className={`zd-set-badge ${
                  sessionInfo?.mfaEnabled ? 'zd-set-badge--ok' : 'zd-set-badge--muted'
                }`}
              >
                {sessionInfo?.mfaEnabled ? 'Enabled' : 'Not Enabled'}
              </span>
            )}
          </div>

          <p className="zd-set-card-desc">
            Protects sensitive actions: password change, account deletion, removing 2FA.
          </p>

          <div style={{ marginTop: 'auto', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {sessionInfo?.mfaEnabled ? (
              <button
                type="button"
                className="zd-set-btn-glass"
                onClick={() => setTotpModal({ open: true, mode: 'unenroll' })}
              >
                <ShieldCheck size={14} />
                <span>Disable 2FA</span>
              </button>
            ) : (
              <button
                type="button"
                className="zd-set-btn-gold"
                onClick={() => setTotpModal({ open: true, mode: 'enroll' })}
              >
                <ShieldCheck size={14} />
                <span>Enable 2FA</span>
              </button>
            )}
          </div>
        </article>
      </div>

      {/* Row 3: Sessions & Login Activity */}
      <article className="zd-set-card">
        <div className="zd-set-card-head">
          <div>
            <span className="zd-set-eyebrow">SESSIONS &amp; LOGIN ACTIVITY</span>
            <h2 className="zd-set-card-title">Active Session &amp; Recent Events</h2>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="zd-set-btn-glass"
              disabled={signingOut}
              onClick={() => void handleSessionAction('sign_out_current')}
            >
              <LogOut size={14} />
              <span>Sign Out This Device</span>
            </button>
            <button
              type="button"
              className="zd-set-btn-danger"
              disabled={signingOut}
              onClick={() => setConfirmSignOutAll(true)}
            >
              <span>Sign Out All Devices</span>
            </button>
          </div>
        </div>

        {loadingActivity ? (
          <div className="zd-set-stack" style={{ gap: 8 }}>
            <div className="zd-set-skeleton" style={{ width: '100%', height: 48 }} />
            <div className="zd-set-skeleton" style={{ width: '75%' }} />
          </div>
        ) : (
          <>
            {sessionInfo && (
              <div className="zd-set-session-box">
                <div>
                  <div style={{ fontWeight: 650, fontSize: '0.88rem', color: '#f8fafc' }}>
                    Current Session · {sessionInfo.browserOs}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 2 }}>
                    Provider: {sessionInfo.authMethod.toUpperCase()}
                    {sessionInfo.expiresAt
                      ? ` · Expires ${new Date(sessionInfo.expiresAt).toLocaleString()}`
                      : ''}
                  </div>
                </div>
                <span className="zd-set-badge zd-set-badge--ok">Active</span>
              </div>
            )}

            <p className="zd-set-card-desc">
              Other devices can&apos;t be listed individually. Use Sign Out All Devices to end
              every session.
            </p>

            {activity.length === 0 ? (
              <p className="zd-set-card-desc">No recent security events recorded yet.</p>
            ) : (
              <div className="zd-set-table-wrap">
                <table className="zd-set-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Method</th>
                      <th>Device</th>
                      <th>IP</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.map((item) => (
                      <tr key={item.id}>
                        <td>{EVENT_LABELS[item.event_type] || item.event_type}</td>
                        <td>{item.auth_method || '—'}</td>
                        <td>{item.user_agent_summary || '—'}</td>
                        <td style={{ fontFamily: 'monospace' }}>{item.ip_masked || '—'}</td>
                        <td>{formatRelativeTime(item.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </article>

      {/* Row 4: Danger Zone */}
      <article id="zd-set-danger-zone" tabIndex={-1} className="zd-set-card zd-set-card--danger">
        <div className="zd-set-card-head">
          <div>
            <span className="zd-set-eyebrow" style={{ color: '#fca5a5' }}>
              DANGER ZONE
            </span>
            <h2 className="zd-set-card-title">Delete Account</h2>
          </div>
          <button
            type="button"
            className="zd-set-btn-danger"
            onClick={() => setDeleteOpen(true)}
          >
            <AlertTriangle size={14} />
            <span>Delete Account</span>
          </button>
        </div>
        <p className="zd-set-card-desc">
          Permanently remove your ZEVRA account, profile, chats, uploaded PDFs, and
          connected app tokens.
        </p>
      </article>

      {/* Confirm Sign Out All Modal */}
      {confirmSignOutAll && (
        <div
          className="zd-set-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Sign Out All Devices"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmSignOutAll(false);
          }}
        >
          <div ref={signOutModalRef} className="zd-set-modal">
            <h2 className="zd-set-card-title">Sign Out All Devices?</h2>
            <p className="zd-set-card-desc">
              This will revoke every active ZEVRA session across all browsers and devices,
              including this one.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="zd-set-btn-glass"
                onClick={() => setConfirmSignOutAll(false)}
                disabled={signingOut}
              >
                Cancel
              </button>
              <button
                type="button"
                className="zd-set-btn-danger"
                disabled={signingOut}
                onClick={() => void handleSessionAction('sign_out_all')}
              >
                {signingOut ? 'Signing Out…' : 'Confirm Sign Out All'}
              </button>
            </div>
          </div>
        </div>
      )}

      <TotpEnrollModal
        open={totpModal.open}
        mode={totpModal.mode}
        onClose={() => {
          pendingRetryRef.current = null;
          setTotpModal((p) => ({ ...p, open: false }));
        }}
        onSuccess={async (completedMode) => {
          setTotpModal((p) => ({ ...p, open: false }));
          if (completedMode === 'enroll') {
            onToast('Two-factor authentication enabled.');
            await loadActivity();
          } else if (completedMode === 'unenroll') {
            onToast('Two-factor authentication disabled.');
            await loadActivity();
          } else if (completedMode === 'challenge' && pendingRetryRef.current) {
            const retry = pendingRetryRef.current;
            pendingRetryRef.current = null;
            await retry();
          }
        }}
      />

      <DeleteAccountModal
        open={deleteOpen}
        hasPasswordIdentity={hasPasswordIdentity}
        onClose={() => setDeleteOpen(false)}
        onRequireAal2={(retryFn) => {
          setDeleteOpen(false);
          pendingRetryRef.current = retryFn;
          setTotpModal({ open: true, mode: 'challenge' });
        }}
      />
    </div>
  );
}
