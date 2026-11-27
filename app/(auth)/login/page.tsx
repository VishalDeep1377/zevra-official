'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import GoogleOAuthButton from '@/features/auth/GoogleOAuthButton';
import TurnstileWidget from '@/features/auth/TurnstileWidget';
import LampLoginRig, { type LampAuthState } from '@/features/auth/components/LampLoginRig';
import { loginSchema } from '@/lib/validations/auth';
import { sanitizeRedirectPath } from '@/lib/security/redirect-guard';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = sanitizeRedirectPath(searchParams.get('next'), '/dashboard');
  const autoTurnOn = Boolean(
    searchParams.get('error') ||
      searchParams.get('message') ||
      searchParams.get('verified') === 'true'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [website, setWebsite] = useState(''); // Honeypot
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const lampState: LampAuthState = success
    ? 'success'
    : loading
      ? 'loading'
      : error
        ? 'error'
        : 'idle';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const parsed = loginSchema.safeParse({
      email,
      password,
      rememberMe,
      turnstileToken,
      website,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check your credentials.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Invalid email or password.');
        setTurnstileReset((n) => n + 1);
        setLoading(false);
        return;
      }

      setSuccess(true);
      window.location.assign(safeNext);
    } catch {
      setError('Unable to sign in right now. Please try again.');
      setLoading(false);
    }
  }

  return (
    <LampLoginRig authState={lampState} autoTurnOn={autoTurnOn}>
      <section className="za-card za-lamp-card" aria-labelledby="login-heading">
      <div className="za-card__head">
        <h2 id="login-heading" className="za-card__title">
          Welcome back
        </h2>
        <p className="za-card__sub">Sign in to your MY ZEVRA workspace.</p>
      </div>

      <GoogleOAuthButton nextPath={safeNext} label="Continue with Google" />

      <div className="za-divider">or sign in with email</div>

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
          <label htmlFor="login-email" className="za-label">
            Email address
          </label>
          <input
            id="login-email"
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
          <div className="za-field__label-row">
            <label htmlFor="login-password" className="za-label">
              Password
            </label>
            <Link href="/forgot-password" className="za-link">
              Forgot password?
            </Link>
          </div>
          <div className="za-input-wrap">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              className="za-input za-input--with-toggle"
              autoComplete="current-password"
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
        </div>

        <label className="za-check-row">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          <span>Keep my session active on this device</span>
        </label>

        <TurnstileWidget onVerify={setTurnstileToken} resetSignal={turnstileReset} />

        {error && (
          <p role="alert" className="za-alert za-alert--err">
            {error}
          </p>
        )}

        <button type="submit" className="za-btn za-btn--primary" disabled={loading}>
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <p className="za-foot-note">
        New to ZEVRA?{' '}
        <Link href="/signup" className="za-link">
          Create an account
        </Link>
      </p>
      </section>
    </LampLoginRig>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="za-lamp-scene" data-lamp="off">
          <section className="za-card" style={{ margin: 'auto' }}>
            <p className="za-card__sub">Loading sign-in...</p>
          </section>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
