'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { sanitizeRedirectPath } from '@/lib/security/redirect-guard';

interface GoogleOAuthButtonProps {
  nextPath?: string;
  label?: string;
}

export default function GoogleOAuthButton({
  nextPath = '/dashboard',
  label = 'Continue with Google',
}: GoogleOAuthButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleGoogleSignIn() {
    setError('');
    setLoading(true);
    try {
      const supabase = createClient();
      const safeNext = sanitizeRedirectPath(nextPath, '/dashboard');
      const origin = window.location.origin;

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (oauthError) {
        setError('Unable to start Google sign-in. Please try again.');
        setLoading(false);
      }
    } catch {
      setError('Google sign-in is not configured yet.');
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className="za-btn za-btn--oauth"
        onClick={handleGoogleSignIn}
        disabled={loading}
      >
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
        <span>{loading ? 'Connecting to Google...' : label}</span>
      </button>
      {error && (
        <p role="alert" className="za-alert za-alert--err" style={{ marginTop: 10 }}>
          {error}
        </p>
      )}
    </div>
  );
}
