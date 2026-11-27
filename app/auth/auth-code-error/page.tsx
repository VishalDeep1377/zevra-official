import Link from 'next/link';
import '@/app/(auth)/auth.css';

export default function AuthCodeErrorPage() {
  return (
    <div className="za-shell" style={{ gridTemplateColumns: '1fr' }}>
      <main className="za-main">
        <section className="za-card" aria-labelledby="auth-error-heading">
          <div className="za-card__head">
            <h1 id="auth-error-heading" className="za-card__title">
              Verification link expired
            </h1>
            <p className="za-card__sub">
              That sign-in or email confirmation link is invalid or has already been used.
            </p>
          </div>

          <p className="za-alert za-alert--err">
            For your security, PKCE verification codes expire quickly and work only once.
          </p>

          <div className="za-form" style={{ marginTop: 22 }}>
            <Link href="/login" className="za-btn za-btn--primary">
              Return to sign in
            </Link>
            <Link href="/forgot-password" className="za-btn za-btn--oauth">
              Request a new recovery link
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
