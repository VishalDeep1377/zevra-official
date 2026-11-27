'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import GoogleOAuthButton from '@/features/auth/GoogleOAuthButton';
import LampLoginRig from '@/features/auth/components/LampLoginRig';
import { sanitizeRedirectPath } from '@/lib/security/redirect-guard';

function LoginContent() {
  const searchParams = useSearchParams();
  const safeNext = sanitizeRedirectPath(searchParams.get('next'), '/dashboard');
  const errorMsg = searchParams.get('error');
  const autoTurnOn = Boolean(
    errorMsg || searchParams.get('message') || searchParams.get('verified') === 'true'
  );

  return (
    <LampLoginRig authState={errorMsg ? 'error' : 'idle'} autoTurnOn={autoTurnOn}>
      <section className="za-card za-lamp-card" aria-labelledby="login-heading">
        <div className="za-card__head">
          <h2 id="login-heading" className="za-card__title">
            Welcome to ZEVRA
          </h2>
          <p className="za-card__sub">
            Sign in or create your MY ZEVRA workspace with Google.
          </p>
        </div>

        <GoogleOAuthButton nextPath={safeNext} label="Continue with Google" />

        {errorMsg && (
          <p role="alert" className="za-alert za-alert--err" style={{ marginTop: 14 }}>
            Unable to complete Google sign-in. Please try again.
          </p>
        )}

        <p className="za-foot-note" style={{ marginTop: 22 }}>
          Protected by Supabase PKCE &amp; Row-Level Security. By continuing, you agree to our{' '}
          <Link href="/terms" className="za-link">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="za-link">
            Privacy Policy
          </Link>
          .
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
