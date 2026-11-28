'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, ShieldCheck, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export type TotpModalMode = 'enroll' | 'unenroll' | 'challenge';

interface TotpEnrollModalProps {
  open: boolean;
  mode: TotpModalMode;
  factorId?: string | null;
  onClose: () => void;
  onSuccess: (mode: TotpModalMode) => void | Promise<void>;
}

export function TotpEnrollModal({
  open,
  mode,
  factorId: existingFactorId,
  onClose,
  onSuccess,
}: TotpEnrollModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [disabledOnProject, setDisabledOnProject] = useState(false);
  const [enrollFactorId, setEnrollFactorId] = useState<string | null>(null);
  const [qrCodeUri, setQrCodeUri] = useState<string | null>(null);
  const [secret, setSecret] = useState<string>('');
  const [code, setCode] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [error, setError] = useState('');

  // Focus capture + Escape + Tab focus trap
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const timer = setTimeout(() => {
      const firstInput = modalRef.current?.querySelector<HTMLElement>(
        'input, button:not([disabled])'
      );
      firstInput?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setError('');
    setDisabledOnProject(false);
    setQrCodeUri(null);
    setSecret('');
    setEnrollFactorId(null);

    if (mode !== 'enroll') return;

    let active = true;
    setLoading(true);

    (async () => {
      try {
        const supabase = createClient();
        // Clean up any stale unverified factors first
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const unverified = (factors?.all ?? []).filter(
          (f) => f.factor_type === 'totp' && f.status === 'unverified'
        );
        for (const f of unverified) {
          await supabase.auth.mfa.unenroll({ factorId: f.id }).catch(() => null);
        }

        const { data, error: enrollErr } = await supabase.auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: 'ZEVRA Authenticator',
        });

        if (!active) return;

        if (enrollErr || !data) {
          const msg = enrollErr?.message || '';
          if (/not enabled|disabled|mfa/i.test(msg)) {
            setDisabledOnProject(true);
          } else {
            setError('Unable to start authenticator setup right now.');
          }
          return;
        }

        setEnrollFactorId(data.id);
        // Safely render SVG as an img data URI (never dangerouslySetInnerHTML)
        const rawQr = data.totp?.qr_code || '';
        const safeUri = rawQr.startsWith('data:image/')
          ? rawQr
          : `data:image/svg+xml;utf8,${encodeURIComponent(rawQr)}`;
        setQrCodeUri(safeUri);
        setSecret(data.totp?.secret || '');
      } catch {
        if (active) setError('Unable to initialize two-factor setup.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [open, mode]);

  if (!open) return null;

  const handleCopySecret = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const supabase = createClient();
      let targetFactorId = mode === 'enroll' ? enrollFactorId : existingFactorId;

      if (!targetFactorId) {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verified = (factors?.totp ?? []).find((f) => f.status === 'verified');
        targetFactorId = verified?.id ?? null;
      }

      if (!targetFactorId) {
        setError('No active authenticator factor found.');
        return;
      }

      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
        factorId: targetFactorId,
        code: cleanCode,
      });

      if (verifyErr) {
        setError('Invalid or expired 6-digit code. Please try again.');
        return;
      }

      if (mode === 'enroll') {
        await fetch('/api/settings/security/mfa/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ event: 'mfa_enrolled' }),
        }).catch(() => null);
      } else if (mode === 'unenroll') {
        const { error: unenrollErr } = await supabase.auth.mfa.unenroll({
          factorId: targetFactorId,
        });
        if (unenrollErr) {
          setError('Unable to remove authenticator right now.');
          return;
        }
        await fetch('/api/settings/security/mfa/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ event: 'mfa_removed' }),
        }).catch(() => null);
      }

      await onSuccess(mode);
    } catch {
      setError('Verification failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    mode === 'enroll'
      ? 'Set Up Two-Factor Auth'
      : mode === 'unenroll'
        ? 'Disable Two-Factor Auth'
        : 'Two-Factor Verification Required';

  return (
    <div
      className="zd-set-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zd-totp-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} className="zd-set-modal">
        <div className="zd-set-card-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} color="#f3d69b" />
            <h2 id="zd-totp-modal-title" className="zd-set-card-title">
              {heading}
            </h2>
          </div>
          <button
            type="button"
            className="zd-set-btn-glass"
            style={{ height: 30, padding: '0 10px' }}
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={14} />
          </button>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '28px 0' }}>
            <Loader2 size={24} className="animate-spin" color="#f3d69b" />
          </div>
        ) : disabledOnProject ? (
          <div className="zd-set-alert zd-set-alert--info">
            Two-factor authentication is not available yet — enable TOTP in Supabase Auth
            settings for this project.
          </div>
        ) : (
          <form className="zd-set-form" onSubmit={handleSubmit}>
            {mode === 'enroll' && qrCodeUri && (
              <>
                <p className="zd-set-card-desc">
                  Scan this QR code with Google Authenticator, 1Password, or Authy, then
                  enter the 6-digit code below.
                </p>
                <div className="zd-set-qr-wrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrCodeUri} alt="ZEVRA Authenticator QR code" />
                </div>
                {secret && (
                  <div className="zd-set-secret-box">
                    <span>{secret}</span>
                    <button
                      type="button"
                      className="zd-set-btn-glass"
                      style={{ height: 28, padding: '0 9px', fontSize: '0.73rem' }}
                      onClick={handleCopySecret}
                    >
                      {copiedSecret ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
              </>
            )}

            {mode === 'unenroll' && (
              <p className="zd-set-card-desc">
                Enter a valid 6-digit code from your authenticator app to confirm removing
                two-factor protection.
              </p>
            )}

            {mode === 'challenge' && (
              <p className="zd-set-card-desc">
                Enter the 6-digit code from your authenticator app to verify this sensitive
                action.
              </p>
            )}

            {error && <div className="zd-set-alert zd-set-alert--err">{error}</div>}

            <div className="zd-set-field">
              <label htmlFor="zd-totp-code">6-Digit Code</label>
              <input
                id="zd-totp-code"
                className="zd-set-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="zd-set-btn-glass"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button type="submit" className="zd-set-btn-gold" disabled={submitting}>
                {submitting
                  ? 'Verifying…'
                  : mode === 'enroll'
                    ? 'Verify & Enable'
                    : mode === 'unenroll'
                      ? 'Verify & Disable'
                      : 'Verify & Continue'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
