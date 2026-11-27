'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import PasswordStrengthMeter from '@/features/auth/PasswordStrengthMeter';
import { resetPasswordSchema } from '@/lib/validations/auth';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please enter a stronger password.');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });

      if (updateError) {
        setError('Your recovery session may have expired. Request a new link.');
        setLoading(false);
        return;
      }

      setSuccess(true);
      window.setTimeout(() => {
        router.push('/dashboard');
        router.refresh();
      }, 1200);
    } catch {
      setError('Unable to update password right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="za-card" aria-labelledby="reset-heading">
      <div className="za-card__head">
        <h2 id="reset-heading" className="za-card__title">
          Choose a new password
        </h2>
        <p className="za-card__sub">
          Set a strong password to protect your MY ZEVRA account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="za-form" noValidate>
        <div className="za-field">
          <label htmlFor="reset-password" className="za-label">
            New password
          </label>
          <div className="za-input-wrap">
            <input
              id="reset-password"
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
          <label htmlFor="reset-confirm" className="za-label">
            Confirm new password
          </label>
          <input
            id="reset-confirm"
            type={showPassword ? 'text' : 'password'}
            className="za-input"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        {error && (
          <p role="alert" className="za-alert za-alert--err">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="za-alert za-alert--ok">
            Password updated. Redirecting to your workspace...
          </p>
        )}

        <button type="submit" className="za-btn za-btn--primary" disabled={loading || success}>
          {loading ? 'Updating...' : 'Update password'}
        </button>
      </form>

      <p className="za-foot-note">
        <Link href="/login" className="za-link">
          Back to sign in
        </Link>
      </p>
    </section>
  );
}
