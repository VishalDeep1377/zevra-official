import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Terms & Conditions | ZEVRA",
  description:
    "Terms and Conditions for ZEVRA AI & Software Development Club at SRMIST Kattankulathur.",
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    title: "Terms & Conditions | ZEVRA",
    description:
      "Terms and Conditions for ZEVRA AI & Software Development Club at SRMIST Kattankulathur.",
    url: "/terms",
    type: "website",
  },
};

export default function TermsPage() {
  return (
    <>
      <Nav />
      <main className="legal-page">
        <div className="legal-page__wrap">
          <Link href="/" className="legal-page__back">
            Back to Home
          </Link>
          <p className="eyebrow">Legal</p>
          <h1 className="legal-page__title">Terms &amp; Conditions</h1>
          <p className="legal-page__updated">Last updated: November 27, 2026</p>

          <section className="legal-page__section">
            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing the ZEVRA website, submitting a membership application, or using the MY
              ZEVRA workspace, you agree to comply with these Terms &amp; Conditions and the
              academic conduct policies of SRMIST Kattankulathur.
            </p>
          </section>

          <section className="legal-page__section">
            <h2>2. Accounts &amp; Acceptable Use</h2>
            <ul>
              <li>Provide accurate information during membership and account registration.</li>
              <li>
                Keep your login credentials confidential and do not attempt to bypass rate limits,
                security checks, or Row-Level Security boundaries.
              </li>
              <li>
                Do not upload malicious code, unlawful content, or unauthorized third-party
                credentials into any ZEVRA workspace.
              </li>
            </ul>
          </section>

          <section className="legal-page__section">
            <h2>3. Intellectual Property</h2>
            <p>
              The ZEVRA name, logo mark, website design, and club publications belong to ZEVRA
              (Department of Computer Applications, SRMIST). Projects built by members during
              hackathons or workshops remain the work of their respective contributors unless
              otherwise specified under an open-source license.
            </p>
          </section>

          <section className="legal-page__section">
            <h2>4. Service Availability</h2>
            <p>
              ZEVRA is a student-led technical club platform provided on an &ldquo;as is&rdquo;
              basis. Features, schedules, and modules may evolve over time without prior notice.
            </p>
          </section>

          <section className="legal-page__section">
            <h2>5. Contact</h2>
            <p>
              Questions regarding these terms may be sent to{" "}
              <a href="mailto:zevra.srm.official@gmail.com">zevra.srm.official@gmail.com</a>.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
