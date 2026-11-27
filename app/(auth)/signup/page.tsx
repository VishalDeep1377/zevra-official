'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import GoogleOAuthButton from '@/features/auth/GoogleOAuthButton';
import PasswordStrengthMeter from '@/features/auth/PasswordStrengthMeter';
import TurnstileWidget from '@/features/auth/TurnstileWidget';
import LampLoginRig, { type LampAuthState } from '@/features/auth/components/LampLoginRig';
import { signupSchema } from '@/lib/validations/auth';

export default function SignupPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [website, setWebsite] = useState(''); // Honeypot

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendMsg, setResendMsg] = useState('');

  const lampState: LampAuthState = verificationSent
    ? 'success'
    : loading
      ? 'loading'
      : error
        ? 'error'
        : 'idle';

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const parsed = signupSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
      acceptTerms,
      turnstileToken,
      website,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please review your details.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Unable to create account.');
        setTurnstileReset((n) => n + 1);
        setLoading(false);
        return;
      }

      if (data?.needsEmailVerification) {
        setVerificationSent(true);
        setCooldown(60);
      } else {
        window.location.assign('/dashboard');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0) return;
    setResendMsg('');
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setResendMsg('Verification link resent. Check your inbox or spam folder.');
        setCooldown(60);
      } else {
        setResendMsg(data?.error || 'Please wait before trying again.');
      }
    } catch {
      setResendMsg('Unable to resend right now.');
    }
  }

  if (verificationSent) {
    return (
      <LampLoginRig authState="success" autoTurnOn>
        <section className="za-card za-lamp-card" aria-labelledby="verify-heading">
          <div className="za-card__head">
            <h2 id="verify-heading" className="za-card__title">
              Verify your email
            </h2>
            <p className="za-card__sub">
              We sent a confirmation link to <strong>{email}</strong>.
            </p>
          </div>

          <p className="za-alert za-alert--ok">
            Click the link in your inbox to activate your MY ZEVRA workspace and sign in automatically.
          </p>

          {resendMsg && (
            <p className="za-card__sub" style={{ marginTop: 14 }}>
              {resendMsg}
            </p>
          )}

          <div className="za-form" style={{ marginTop: 20 }}>
            <button
              type="button"
              className="za-btn za-btn--oauth"
              onClick={handleResend}
              disabled={cooldown > 0}
            >
              {cooldown > 0 ? `Resend available in ${cooldown}s` : 'Resend verification email'}
            </button>
            <Link href="/login" className="za-btn za-btn--primary">
              Back to sign in
            </Link>
          </div>
        </section>
      </LampLoginRig>
    );
  }

  return (
    <LampLoginRig authState={lampState}>
      <section className="za-card za-lamp-card" aria-labelledby="signup-heading">
      <div className="za-card__head">
        <h2 id="signup-heading" className="za-card__title">
          Create your account
        </h2>
        <p className="za-card__sub">Join ZEVRA across all 8 AI &amp; engineering pillars.</p>
      </div>

      <GoogleOAuthButton nextPath="/dashboard" label="Continue with Google" />

      <div className="za-divider">or sign up with email</div>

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
          <label htmlFor="signup-name" className="za-label">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            className="za-input"
            autoComplete="name"
            required
            placeholder="Vishal Deep"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>

        <div className="za-field">
          <label htmlFor="signup-email" className="za-label">
            Email address
          </label>
          <input
            id="signup-email"
            type="email"
            className="za-input"
            autoComplete="email"
            required
            placeholder="you@srmist.edu.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="za-field">
          <label htmlFor="signup-password" className="za-label">
            Password
          </label>
          <div className="za-input-wrap">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              className="za-input za-input--with-toggle"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="za-eye-btn"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <PasswordStrengthMeter password={password} />
        </div>

        <div className="za-field">
          <label htmlFor="signup-confirm" className="za-label">
            Confirm password
          </label>
          <input
            id="signup-confirm"
            type={showPassword ? 'text' : 'password'}
            className="za-input"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        <label className="za-check-row">
          <input
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
          />
          <span>I agree to the ZEVRA community guidelines &amp; acceptable use policy.</span>
        </label>

        <TurnstileWidget onVerify={setTurnstileToken} resetSignal={turnstileReset} />

        {error && (
          <p role="alert" className="za-alert za-alert--err">
            {error}
          </p>
        )}

        <button type="submit" className="za-btn za-btn--primary" disabled={loading}>
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="za-foot-note">
        Already have an account?{' '}
        <Link href="/login" className="za-link">
          Sign in
        </Link>
      </p>
      </section>
    </LampLoginRig>
  );
}
