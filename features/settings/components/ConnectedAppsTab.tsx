'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ChevronDown,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Unlink,
  X,
} from 'lucide-react';
import type { ConnectedAppView, OAuthProviderId } from '../types';

interface ConnectedAppsTabProps {
  onToast: (msg: string) => void;
}

const PROVIDER_ORDER: OAuthProviderId[] = ['github', 'google_drive', 'notion', 'canva'];

const PROVIDER_COPY: Record<OAuthProviderId, { name: string; desc: string }> = {
  github: { name: 'GitHub', desc: 'Repositories, code, development' },
  google_drive: { name: 'Google Drive', desc: 'Files, documents, research' },
  notion: { name: 'Notion', desc: 'Notes, knowledge workspace' },
  canva: { name: 'Canva', desc: 'Design and creative workflows' },
};

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Connection cancelled — permission was not granted.',
  invalid_state: 'Security check expired. Please try connecting again.',
  session_mismatch: 'Session mismatch detected. Please sign in and retry.',
  token_exchange_failed: 'Unable to complete OAuth connection with provider.',
  rate_limited: 'Too many connection attempts. Please wait a moment.',
  provider_error: 'The provider returned an error during authorization.',
  server_error: 'Unable to save connection right now. Please try again.',
};

function formatLastSynced(iso: string | null): string {
  if (!iso) return 'Never synced';
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return 'Synced just now';
  if (diffSec < 3600) return `Synced ${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 86400) return `Synced ${Math.floor(diffSec / 3600)}h ago`;
  return `Synced ${Math.floor(diffSec / 86400)}d ago`;
}

function ProviderGlyph({ provider }: { provider: OAuthProviderId }) {
  if (provider === 'github') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.7 1.25 3.36.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.26 5.68.42.36.79 1.06.79 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
      </svg>
    );
  }
  if (provider === 'google_drive') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <path d="M9 3h6l6 10.5L18 19H6l-3-5.5L9 3Z" />
        <path d="M3 13.5h18" />
        <path d="M9 3l6 16" />
      </svg>
    );
  }
  if (provider === 'notion') {
    return (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M4.5 4.2 15.6 3c1.1-.1 1.4.1 2.1.6l2.4 1.7c.4.3.5.5.5 1v13.2c0 .8-.3 1.2-1.2 1.3l-12.1.7c-.8 0-1.2-.2-1.6-.7L3.6 18c-.4-.5-.6-.9-.6-1.5V5.4c0-.7.3-1.1 1.5-1.2Zm2.3 3.7v9.8l2 .1V11l4.8 7h1.9V8l-1.9-.1v6.4L9 7.8l-2.2.1Z" />
      </svg>
    );
  }
  return (
    <span style={{ fontWeight: 800, fontSize: '0.95rem' }} aria-hidden="true">
      C
    </span>
  );
}

export function ConnectedAppsTab({ onToast }: ConnectedAppsTabProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [apps, setApps] = useState<ConnectedAppView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [rowError, setRowError] = useState('');
  const [manualNotice, setManualNotice] = useState('');
  const [syncingProvider, setSyncingProvider] = useState<OAuthProviderId | null>(null);
  const [disconnectTarget, setDisconnectTarget] = useState<ConnectedAppView | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const modalRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  const fetchApps = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/settings/integrations');
      const json = (await res.json().catch(() => ({}))) as {
        apps?: ConnectedAppView[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(json.apps)) {
        setLoadError(json.error || 'Unable to load connected apps.');
        return;
      }
      const ordered = [...json.apps].sort(
        (a, b) => PROVIDER_ORDER.indexOf(a.provider) - PROVIDER_ORDER.indexOf(b.provider)
      );
      setApps(ordered);
    } catch {
      setLoadError('Network error loading connected apps.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchApps();
  }, [fetchApps]);

  // Handle OAuth return params (?connected= / ?error=) safely without exposing raw query text
  useEffect(() => {
    const connected = searchParams.get('connected');
    const oauthErr = searchParams.get('error');
    if (!connected && !oauthErr) return;

    if (connected && connected in PROVIDER_COPY) {
      const name = PROVIDER_COPY[connected as OAuthProviderId].name;
      onToast(`${name} connected successfully.`);
    } else if (oauthErr) {
      const safeMsg =
        OAUTH_ERROR_MESSAGES[oauthErr] || 'Unable to connect app. Please try again.';
      setRowError(safeMsg);
    }

    router.replace('/dashboard/settings?tab=integrations', { scroll: false });
  }, [searchParams, router, onToast]);

  // Focus trap for Disconnect confirm modal
  useEffect(() => {
    if (!disconnectTarget) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      modalRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus();
    }, 30);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setDisconnectTarget(null);
        return;
      }
      if (e.key === 'Tab' && modalRef.current) {
        const btns = modalRef.current.querySelectorAll<HTMLElement>('button:not([disabled])');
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
      prevFocusRef.current?.focus();
    };
  }, [disconnectTarget]);

  const handleSync = async (provider: OAuthProviderId) => {
    setRowError('');
    setSyncingProvider(provider);
    try {
      const res = await fetch(`/api/settings/integrations/${provider}/sync`, {
        method: 'POST',
      });
      const json = (await res.json().catch(() => ({}))) as {
        status?: 'connected' | 'expired';
        lastSyncedAt?: string;
        providerAccountLabel?: string;
        error?: string;
      };

      if (!res.ok) {
        setRowError(json.error || 'Unable to sync connection.');
        if (res.status === 401) {
          setApps((prev) =>
            prev.map((a) => (a.provider === provider ? { ...a, status: 'expired' } : a))
          );
        }
        return;
      }

      setApps((prev) =>
        prev.map((a) =>
          a.provider === provider
            ? {
                ...a,
                status: json.status ?? 'connected',
                lastSyncedAt: json.lastSyncedAt ?? new Date().toISOString(),
                providerAccountLabel: json.providerAccountLabel ?? a.providerAccountLabel,
              }
            : a
        )
      );
      onToast(`${PROVIDER_COPY[provider].name} synced.`);
    } catch {
      setRowError('Network error syncing app.');
    } finally {
      setSyncingProvider(null);
    }
  };

  const handleDisconnect = async () => {
    if (!disconnectTarget) return;
    const provider = disconnectTarget.provider;
    const displayName = PROVIDER_COPY[provider].name;

    setDisconnecting(true);
    setRowError('');
    setManualNotice('');

    try {
      const res = await fetch(`/api/settings/integrations/${provider}`, {
        method: 'DELETE',
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        requiresManualRevoke?: boolean;
        error?: string;
      };

      if (!res.ok) {
        setRowError(json.error || 'Unable to disconnect app.');
        return;
      }

      setApps((prev) =>
        prev.map((a) =>
          a.provider === provider
            ? {
                ...a,
                status: 'not_connected',
                providerAccountLabel: null,
                scopes: [],
                lastSyncedAt: null,
                connectedAt: null,
              }
            : a
        )
      );
      setDisconnectTarget(null);

      if (json.requiresManualRevoke) {
        setManualNotice(
          `Disconnected from ZEVRA. Also remove ZEVRA's access in your ${displayName} settings.`
        );
      } else {
        onToast(`${displayName} disconnected.`);
      }
    } catch {
      setRowError('Network error disconnecting app.');
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="zd-set-stack">
      <article className="zd-set-card">
        <div className="zd-set-card-head">
          <div>
            <span className="zd-set-eyebrow">CONNECTED APPS</span>
            <h2 className="zd-set-card-title">OAuth 2.0 Integrations</h2>
            <p className="zd-set-card-desc">
              Connections are stored securely. Features that use them are rolling out.
            </p>
          </div>
        </div>

        {rowError && <div className="zd-set-alert zd-set-alert--err">{rowError}</div>}
        {manualNotice && <div className="zd-set-alert zd-set-alert--info">{manualNotice}</div>}

        {loading ? (
          <div className="zd-set-stack" style={{ gap: 10 }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="zd-set-skeleton" style={{ width: '100%', height: 74 }} />
            ))}
          </div>
        ) : loadError ? (
          <div className="zd-set-alert zd-set-alert--err" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span>{loadError}</span>
            <button type="button" className="zd-set-btn-glass" onClick={() => void fetchApps()}>
              Retry
            </button>
          </div>
        ) : (
          <div className="zd-set-apps-list">
            {apps.map((app) => {
              const copy = PROVIDER_COPY[app.provider];
              const isConnected = app.status === 'connected';
              const isExpired = app.status === 'expired';
              const isSyncing = syncingProvider === app.provider;
              const headingId = `zd-app-name-${app.provider}`;

              return (
                <section
                  key={app.provider}
                  className="zd-set-app-row"
                  role="group"
                  aria-labelledby={headingId}
                >
                  <div className="zd-set-app-main">
                    <div className="zd-set-app-orb">
                      <ProviderGlyph provider={app.provider} />
                    </div>

                    <div className="zd-set-app-info">
                      <div className="zd-set-app-title-row">
                        <h3 id={headingId} className="zd-set-app-name">
                          {copy.name}
                        </h3>
                        {!app.configured ? (
                          <span className="zd-set-badge zd-set-badge--muted">
                            OAuth Setup Required
                          </span>
                        ) : isConnected ? (
                          <span className="zd-set-badge zd-set-badge--ok">
                            <span aria-hidden="true">●</span> Connected
                          </span>
                        ) : isExpired ? (
                          <span className="zd-set-badge zd-set-badge--warn">Expired</span>
                        ) : (
                          <span className="zd-set-badge zd-set-badge--muted">
                            Not Connected
                          </span>
                        )}
                      </div>

                      <p className="zd-set-app-desc">{copy.desc}</p>

                      {(isConnected || isExpired) && (
                        <div className="zd-set-app-meta">
                          {app.providerAccountLabel && (
                            <span className="zd-set-badge zd-set-badge--mono">
                              {app.providerAccountLabel}
                            </span>
                          )}
                          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                            {formatLastSynced(app.lastSyncedAt)}
                          </span>
                          {app.scopeLabels.map((lbl) => (
                            <span key={lbl} className="zd-set-badge">
                              {lbl}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="zd-set-app-actions">
                    {!app.configured ? (
                      <button
                        type="button"
                        className="zd-set-btn-gold"
                        disabled
                        title="Configure provider OAuth credentials and encryption key in environment variables"
                        aria-label={`Connect ${copy.name} (OAuth setup required)`}
                      >
                        Connect
                      </button>
                    ) : isConnected ? (
                      <>
                        <button
                          type="button"
                          className="zd-set-btn-glass"
                          disabled={isSyncing}
                          onClick={() => void handleSync(app.provider)}
                          aria-label={`Sync Now for ${copy.name}`}
                        >
                          {isSyncing ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <RefreshCw size={14} />
                          )}
                          <span>{isSyncing ? 'Syncing…' : 'Sync Now'}</span>
                        </button>
                        <button
                          type="button"
                          className="zd-set-btn-glass"
                          onClick={() => setDisconnectTarget(app)}
                          aria-label={`Disconnect ${copy.name}`}
                        >
                          <Unlink size={14} />
                          <span>Disconnect</span>
                        </button>
                      </>
                    ) : isExpired ? (
                      <>
                        <a
                          href={`/api/settings/integrations/${app.provider}/connect`}
                          className="zd-set-btn-gold"
                          style={{ textDecoration: 'none' }}
                          aria-label={`Reconnect ${copy.name}`}
                        >
                          Reconnect
                        </a>
                        <button
                          type="button"
                          className="zd-set-btn-glass"
                          onClick={() => setDisconnectTarget(app)}
                          aria-label={`Disconnect ${copy.name}`}
                        >
                          <Unlink size={14} />
                          <span>Disconnect</span>
                        </button>
                      </>
                    ) : (
                      <a
                        href={`/api/settings/integrations/${app.provider}/connect`}
                        className="zd-set-btn-gold"
                        style={{ textDecoration: 'none' }}
                        aria-label={`Connect ${copy.name}`}
                      >
                        Connect
                      </a>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <details className="zd-set-details">
          <summary className="zd-set-details-summary">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <ShieldCheck size={14} color="#f3d69b" />
              <span>How ZEVRA protects your connected app tokens</span>
            </span>
            <ChevronDown size={14} />
          </summary>
          <div className="zd-set-details-body">
            <p>
              ZEVRA uses OAuth 2.0 with AES-256-GCM encrypted server-side tokens. Your
              passwords are never shared.
            </p>
            <p>
              You can disconnect anytime. Disconnecting deletes ZEVRA&apos;s stored copy of
              your tokens.
            </p>
          </div>
        </details>
      </article>

      {disconnectTarget && (
        <div
          className="zd-set-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="zd-disc-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDisconnectTarget(null);
          }}
        >
          <div ref={modalRef} className="zd-set-modal">
            <div className="zd-set-card-head">
              <h2 id="zd-disc-modal-title" className="zd-set-card-title">
                Disconnect {PROVIDER_COPY[disconnectTarget.provider].name}?
              </h2>
              <button
                type="button"
                className="zd-set-btn-glass"
                style={{ height: 30, padding: '0 10px' }}
                onClick={() => setDisconnectTarget(null)}
                aria-label="Close modal"
              >
                <X size={14} />
              </button>
            </div>
            <p className="zd-set-card-desc">
              This will delete ZEVRA&apos;s stored OAuth tokens for{' '}
              <strong>{PROVIDER_COPY[disconnectTarget.provider].name}</strong>. You can
              reconnect anytime.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="zd-set-btn-glass"
                onClick={() => setDisconnectTarget(null)}
                disabled={disconnecting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="zd-set-btn-danger"
                disabled={disconnecting}
                onClick={() => void handleDisconnect()}
              >
                {disconnecting ? 'Disconnecting…' : 'Disconnect'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
