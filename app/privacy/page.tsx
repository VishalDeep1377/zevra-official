import type { Metadata } from 'next';
import Link from 'next/link';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Privacy Policy | ZEVRA',
  description:
    'Plain-language privacy summary for ZEVRA — data collected, AI & infrastructure processors, retention, and your data controls.',
  alternates: {
    canonical: '/privacy',
  },
  openGraph: {
    title: 'Privacy Policy | ZEVRA',
    description:
      'Plain-language privacy summary for ZEVRA — data collected, AI & infrastructure processors, retention, and your data controls.',
    url: '/privacy',
    type: 'website',
  },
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
          <p className="eyebrow">ZEVRA · Privacy</p>
          <h1 className="legal-page__title">Privacy Policy</h1>
          <p className="legal-page__updated">Last updated: November 28, 2026</p>

          <section className="legal-page__section">
            <h2>1. What We Collect</h2>
            <ul>
              <li>
                <strong>Account &amp; Identity:</strong> Name, email address, username,
                avatar URL, and membership application details.
              </li>
              <li>
                <strong>Builder Profile Content:</strong> Optional department, graduation
                year, availability status, social links, visibility setting, and 8-pillar
                activity counts.
              </li>
              <li>
                <strong>ZEVRA Intelligence Data:</strong> Saved chat threads, messages,
                prompt history, generated artifacts, AI memory facts, and uploaded PDF
                metadata and text chunks (when enabled).
              </li>
              <li>
                <strong>Security &amp; Login Activity:</strong> Masked IP addresses, browser/OS
                user-agent summaries, and security event types (sign-in, password/email
                change, 2FA events).
              </li>
              <li>
                <strong>Connected Apps Metadata:</strong> Provider name, account label,
                granted OAuth scopes, sync timestamps, and encrypted OAuth tokens.
              </li>
            </ul>
          </section>

          <section className="legal-page__section">
            <h2>2. AI &amp; Infrastructure Processors</h2>
            <p>
              When you use ZEVRA Intelligence, your prompts and relevant context are sent to
              third-party AI providers. Each provider&apos;s own terms govern how it handles
              data you send, including retention and possible use for model improvement on
              free tiers.
            </p>
            <ul>
              <li>
                <strong>Google Gemini API:</strong> Chat, intent detection, memory
                extraction, claim verification, PDF embeddings, and fallback voice
                transcription.
              </li>
              <li>
                <strong>GroqCloud:</strong> Chat responses and primary voice dictation
                (Whisper).
              </li>
              <li>
                <strong>OpenRouter:</strong> Free-tier selectable and fallback chat routing.
              </li>
              <li>
                <strong>Tavily Search:</strong> Live web search queries and verification
                snippets when Web Search is enabled.
              </li>
              <li>
                <strong>Supabase:</strong> Authentication, Postgres database, and avatar
                file storage.
              </li>
              <li>
                <strong>Vercel:</strong> Application hosting and serverless API execution.
              </li>
              <li>
                <strong>Upstash:</strong> Distributed Redis search cache (6 hours) and
                sliding-window rate limiting keyed to user ID or IP.
              </li>
            </ul>
          </section>

          <section className="legal-page__section">
            <h2>3. Connected App OAuth Tokens</h2>
            <p>
              OAuth access and refresh tokens for GitHub, Google Drive, Notion, and Canva are
              encrypted server-side with AES-256-GCM, are never exposed to browser scripts,
              and are deleted when you disconnect the app or delete your account.
            </p>
          </section>

          <section className="legal-page__section">
            <h2>4. Data Retention</h2>
            <ul>
              <li>
                <strong>Chats, messages, memories, uploaded PDFs &amp; chunks:</strong> Kept
                until you delete them or delete your account.
              </li>
              <li>
                <strong>Web search cache (Upstash):</strong> Expires automatically after 6
                hours.
              </li>
              <li>
                <strong>Login activity logs:</strong> Retained up to 90 days or the latest
                100 entries per user.
              </li>
              <li>
                <strong>Connected app OAuth tokens:</strong> Kept until disconnected or
                account deletion.
              </li>
            </ul>
          </section>

          <section className="legal-page__section">
            <h2>5. Your Controls</h2>
            <p>
              In{' '}
              <Link href="/dashboard/settings?tab=privacy" style={{ color: '#f3d69b' }}>
                Account &amp; Settings
              </Link>
              , you can edit your profile, toggle chat history and AI memory, clear
              conversation history, delete uploaded PDFs, export your data as JSON,
              disconnect OAuth apps, sign out all devices, or permanently delete your
              account.
            </p>
          </section>

          <section className="legal-page__section">
            <h2>6. Cookies</h2>
            <p>
              ZEVRA uses strictly necessary HTTP-only session cookies (Supabase SSR) to keep
              you signed in and short-lived HTTP-only state cookies during OAuth connections.
              No third-party advertising or analytics tracking cookies are used.
            </p>
          </section>

          <section className="legal-page__section">
            <h2>7. Contact</h2>
            <p>
              Questions or privacy requests can be sent to{' '}
              <a href="mailto:zevra.srm.official@gmail.com">
                zevra.srm.official@gmail.com
              </a>
              .
            </p>
            <p style={{ marginTop: 14, fontSize: '0.84rem', opacity: 0.78 }}>
              This policy is a plain-language summary and has not been reviewed by a lawyer.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
