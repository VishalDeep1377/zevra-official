import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Privacy Policy | ZEVRA",
  description:
    "Privacy Policy for ZEVRA AI & Software Development Club at SRMIST Kattankulathur.",
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <Nav />
      <main className="legal-page">
        <div className="legal-page__wrap">
          <Link href="/" className="legal-page__back">
            Back to Home
          </Link>
          <p className="eyebrow">Legal</p>
          <h1 className="legal-page__title">Privacy Policy</h1>
          <p className="legal-page__updated">Last updated: November 27, 2026</p>

          <section className="legal-page__section">
            <h2>1. Who We Are</h2>
            <p>
              ZEVRA is the AI &amp; Software Development Club of the Department of Computer
              Applications, SRM Institute of Science and Technology (SRMIST), Kattankulathur,
              Tamil Nadu 603203.
            </p>
          </section>

          <section className="legal-page__section">
            <h2>2. Information We Collect</h2>
            <ul>
              <li>
                <strong>Membership Applications:</strong> When you submit the &ldquo;Become a
                member&rdquo; form, we store your name, email address, department/year, and area
                of interest in our Supabase Postgres database.
              </li>
              <li>
                <strong>Account &amp; Authentication Data:</strong> When you sign up with email or
                Google OAuth, we store your profile details (name, email, avatar URL) and
                workspace metadata to operate your MY ZEVRA workspace.
              </li>
              <li>
                <strong>Security &amp; Abuse Prevention:</strong> Request metadata is processed by
                Cloudflare Turnstile and Upstash Redis rate limiting to prevent automated abuse.
              </li>
            </ul>
          </section>

          <section className="legal-page__section">
            <h2>3. How We Use Information</h2>
            <p>
              We use your information strictly to review club membership applications, authenticate
              your MY ZEVRA account, maintain workspace state across our 8 platform modules, and
              communicate important club updates or verification links. We do not sell or rent
              personal data to third parties.
            </p>
          </section>

          <section className="legal-page__section">
            <h2>4. Cookies &amp; Local Storage</h2>
            <p>
              Essential HTTP-only session cookies are used by Supabase SSR authentication to keep
              you signed in securely. Local storage is used only for UI preferences such as sidebar
              collapse state.
            </p>
          </section>

          <section className="legal-page__section">
            <h2>5. Data Retention &amp; Deletion</h2>
            <p>
              You may request access to, correction of, or deletion of your account and
              membership records at any time by emailing{" "}
              <a href="mailto:zevra.srm.official@gmail.com">zevra.srm.official@gmail.com</a>.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
