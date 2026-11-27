import Link from 'next/link';
import '@/app/(auth)/auth.css';

interface AuthCodeErrorPageProps {
  searchParams: Promise<{ reason?: string }>;
}

export default async function AuthCodeErrorPage({ searchParams }: AuthCodeErrorPageProps) {
  const { reason } = await searchParams;
  const displayReason =
    reason?.trim() ||
    'The authorization code was invalid, expired, or rejected by the authentication provider.';

  return (
    <div className="za-shell" style={{ gridTemplateColumns: '1fr' }}>
      <main className="za-main">
        <section className="za-card" aria-labelledby="auth-error-heading">
          <div className="za-card__head">
            <h1 id="auth-error-heading" className="za-card__title">
              Sign-in could not be completed
            </h1>
            <p className="za-card__sub">
              Your Google or GitHub sign-in session could not be verified.
            </p>
          </div>

          <p className="za-alert za-alert--err">{displayReason}</p>

          <div className="za-form" style={{ marginTop: 22 }}>
            <Link href="/login" className="za-btn za-btn--primary">
              Return to sign in
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
