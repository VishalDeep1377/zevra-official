'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import GoogleOAuthButton, { GitHubOAuthButton } from '@/features/auth/GoogleOAuthButton';
import TurnstileWidget from '@/features/auth/TurnstileWidget';
import LampLoginRig from '@/features/auth/components/LampLoginRig';
import ModernLoader from '@/components/ui/ModernLoader';
import { sanitizeRedirectPath } from '@/lib/security/redirect-guard';

function LoginContent() {
  const searchParams = useSearchParams();
  const safeNext = sanitizeRedirectPath(searchParams.get('next'), '/dashboard');
  const errorMsg = searchParams.get('error');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [resetSignal, setResetSignal] = useState(0);
  const hasTurnstile = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim());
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
            Sign in or create your MY ZEVRA workspace with Google or GitHub.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <GoogleOAuthButton
            nextPath={safeNext}
            label="Continue with Google"
            disabled={hasTurnstile && !turnstileToken}
            turnstileToken={turnstileToken}
            onTurnstileFail={() => setResetSignal((s) => s + 1)}
          />
          <GitHubOAuthButton
            nextPath={safeNext}
            label="Continue with GitHub"
            disabled={hasTurnstile && !turnstileToken}
            turnstileToken={turnstileToken}
            onTurnstileFail={() => setResetSignal((s) => s + 1)}
          />
        </div>

        {hasTurnstile && (
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center' }}>
            <TurnstileWidget
              onVerify={(token) => setTurnstileToken(token)}
              resetSignal={resetSignal}
            />
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="za-alert za-alert--err" style={{ marginTop: 14 }}>
            Unable to complete sign-in. Please try again.
          </p>
        )}

        <p className="za-foot-note" style={{ marginTop: 22 }}>
          Protected by ZEVRA Workspace Security. By continuing, you agree to our{' '}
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
          <ModernLoader
            variant="inline"
            words={['Preparing sign-in...', 'Connecting workspace...', 'Almost ready...']}
          />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
