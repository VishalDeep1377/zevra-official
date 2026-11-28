'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface DeleteAccountModalProps {
  open: boolean;
  hasPasswordIdentity: boolean;
  onClose: () => void;
  onRequireAal2: (retryCallback: () => Promise<void>) => void;
}

export function DeleteAccountModal({
  open,
  hasPasswordIdentity,
  onClose,
  onRequireAal2,
}: DeleteAccountModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [confirmationText, setConfirmationText] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setConfirmationText('');
    setPassword('');
    setError('');

    const timer = setTimeout(() => {
      modalRef.current?.querySelector<HTMLElement>('input, button:not([disabled])')?.focus();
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

  if (!open) return null;

  const executeDelete = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/settings/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmationText,
          ...(hasPasswordIdentity ? { password } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        code?: string;
        redirectTo?: string;
      };

      if (res.status === 403 && json.code === 'AAL2_REQUIRED') {
        setSubmitting(false);
        onRequireAal2(executeDelete);
        return;
      }

      if (!res.ok) {
        setError(json.error || 'Unable to delete account.');
        return;
      }

      window.location.href = json.redirectTo || '/';
    } catch {
      setError('Network error while deleting account.');
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit =
    confirmationText === 'DELETE MY ACCOUNT' &&
    (!hasPasswordIdentity || password.length > 0) &&
    !submitting;

  return (
    <div
      className="zd-set-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zd-del-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} className="zd-set-modal">
        <div className="zd-set-card-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={18} color="#fca5a5" />
            <h2 id="zd-del-modal-title" className="zd-set-card-title">
              Delete Account Permanently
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

        <p className="zd-set-card-desc">
          This permanently deletes your ZEVRA profile, workspace chats, uploaded PDFs,
          memories, and connected app links. This cannot be undone.
        </p>

        {!hasPasswordIdentity && (
          <div className="zd-set-alert zd-set-alert--info">
            OAuth accounts require a recent sign-in within the last 15 minutes before
            deletion.
          </div>
        )}

        {error && <div className="zd-set-alert zd-set-alert--err">{error}</div>}

        <form
          className="zd-set-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) void executeDelete();
          }}
        >
          {hasPasswordIdentity && (
            <div className="zd-set-field">
              <label htmlFor="zd-del-pw">Current Password</label>
              <input
                id="zd-del-pw"
                type="password"
                className="zd-set-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          )}

          <div className="zd-set-field">
            <label htmlFor="zd-del-confirm">
              Type <strong>DELETE MY ACCOUNT</strong> to confirm
            </label>
            <input
              id="zd-del-confirm"
              className="zd-set-input"
              placeholder="DELETE MY ACCOUNT"
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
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
            <button type="submit" className="zd-set-btn-danger" disabled={!canSubmit}>
              {submitting ? 'Deleting…' : 'Delete My Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
