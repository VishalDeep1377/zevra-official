'use client';

import { useState, type ReactNode } from 'react';
import { createClient } from '@/lib/supabase/client';
import { sanitizeRedirectPath } from '@/lib/security/redirect-guard';

type OAuthProvider = 'google' | 'github';

interface OAuthButtonProps {
  nextPath?: string;
  label?: string;
  disabled?: boolean;
  turnstileToken?: string;
  onTurnstileFail?: () => void;
}

interface ProviderConfig {
  name: string;
  defaultLabel: string;
  scopes?: string;
  queryParams?: Record<string, string>;
  icon: ReactNode;
}

const PROVIDER_CONFIG: Record<OAuthProvider, ProviderConfig> = {
  google: {
    name: 'Google',
    defaultLabel: 'Continue with Google',
    queryParams: {
      access_type: 'offline',
      prompt: 'consent',
    },
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M12 5.04c1.64 0 3.11.56 4.27 1.67l3.2-3.2C17.53 1.71 14.96.67 12 .67 7.31.67 3.25 3.36 1.28 7.29l3.73 2.9C5.89 7.2 8.7 5.04 12 5.04z"
        />
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.44a5.51 5.51 0 0 1-2.39 3.61l3.67 2.85c2.14-1.98 3.77-4.89 3.77-8.65z"
        />
        <path
          fill="#FBBC05"
          d="M5.01 14.19A7.19 7.19 0 0 1 4.63 12c0-.76.13-1.5.38-2.19L1.28 6.91A11.96 11.96 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l3.73-3.2z"
        />
        <path
          fill="#34A853"
          d="M12 23.33c3.24 0 5.96-1.07 7.95-2.91l-3.67-2.85c-1.08.72-2.46 1.15-4.28 1.15-3.3 0-6.11-2.16-6.99-5.08l-3.73 2.9C3.25 20.64 7.31 23.33 12 23.33z"
        />
      </svg>
    ),
  },
  github: {
    name: 'GitHub',
    defaultLabel: 'Continue with GitHub',
    scopes: 'read:user user:email',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"
        />
      </svg>
    ),
  },
};

function OAuthButton({
  provider,
  nextPath = '/dashboard',
  label,
  disabled = false,
  turnstileToken,
  onTurnstileFail,
}: OAuthButtonProps & { provider: OAuthProvider }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const config = PROVIDER_CONFIG[provider];

  async function handleOAuthSignIn() {
    setError('');
    setLoading(true);
    try {
      if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()) {
        const verifyRes = await fetch('/api/auth/turnstile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: turnstileToken ?? '' }),
        });
        const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };
        if (!verifyRes.ok || !verifyJson.ok) {
          setError(verifyJson.error || 'Please complete the security verification check.');
          setLoading(false);
          onTurnstileFail?.();
          return;
        }
      }

      const supabase = createClient();
      const safeNext = sanitizeRedirectPath(nextPath, '/dashboard');
      const origin = window.location.origin;

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
          ...(config.scopes ? { scopes: config.scopes } : {}),
          ...(config.queryParams ? { queryParams: config.queryParams } : {}),
        },
      });

      if (oauthError) {
        setError(`Unable to start ${config.name} sign-in. Please try again.`);
        setLoading(false);
      }
    } catch {
      setError(`${config.name} sign-in is not configured yet.`);
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className="za-btn za-btn--oauth"
        onClick={handleOAuthSignIn}
        disabled={loading || disabled}
      >
        {config.icon}
        <span>{loading ? `Connecting to ${config.name}...` : (label ?? config.defaultLabel)}</span>
      </button>
      {error && (
        <p role="alert" className="za-alert za-alert--err" style={{ marginTop: 10 }}>
          {error}
        </p>
      )}
    </div>
  );
}

export default function GoogleOAuthButton(props: OAuthButtonProps) {
  return <OAuthButton provider="google" {...props} />;
}

export function GitHubOAuthButton(props: OAuthButtonProps) {
  return <OAuthButton provider="github" {...props} />;
}
