'use client';

import { useState } from 'react';
import Link from 'next/link';
import TurnstileWidget from '@/features/auth/TurnstileWidget';
import { forgotPasswordSchema } from '@/lib/validations/auth';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [website, setWebsite] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSentMessage('');

    const parsed = forgotPasswordSchema.safeParse({
      email,
      turnstileToken,
      website,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Unable to process request.');
      } else {
        setSentMessage(
          data?.message ||
            'If an account exists for this email, a recovery link has been sent.'
        );
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="za-card" aria-labelledby="forgot-heading">
      <div className="za-card__head">
        <h2 id="forgot-heading" className="za-card__title">
          Reset your password
        </h2>
        <p className="za-card__sub">
          Enter your email and we&rsquo;ll send a secure recovery link.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="za-form" noValidate>
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          className="za-honeypot"
          aria-hidden="true"
        />

        <div className="za-field">
          <label htmlFor="forgot-email" className="za-label">
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            className="za-input"
            autoComplete="email"
            required
            placeholder="you@srmist.edu.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <TurnstileWidget onVerify={setTurnstileToken} />

        {error && (
          <p role="alert" className="za-alert za-alert--err">
            {error}
          </p>
        )}
        {sentMessage && (
          <p role="status" className="za-alert za-alert--ok">
            {sentMessage}
          </p>
        )}

        <button type="submit" className="za-btn za-btn--primary" disabled={loading}>
          {loading ? 'Sending link...' : 'Send recovery link'}
        </button>
      </form>

      <p className="za-foot-note">
        Remembered it?{' '}
        <Link href="/login" className="za-link">
          Back to sign in
        </Link>
      </p>
    </section>
  );
}
