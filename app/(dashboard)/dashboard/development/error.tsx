'use client';

export default function DevelopmentError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="zd-hero-banner">
      <div>
        <p className="zd-eyebrow">Development Notice</p>
        <h1 className="zd-page-title">Unable to load Development</h1>
      </div>
      <button type="button" onClick={reset} className="zd-pill zd-pill--gold" style={{ cursor: 'pointer' }}>
        Retry
      </button>
    </div>
  );
}
