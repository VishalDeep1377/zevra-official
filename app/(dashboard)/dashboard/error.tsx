'use client';

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="zd-hero-banner">
      <div>
        <p className="zd-eyebrow">Workspace Notice</p>
        <h1 className="zd-page-title">Unable to load this view</h1>
        <p className="zd-page-sub">
          Something interrupted loading your workspace. Try refreshing this section.
        </p>
      </div>
      <button type="button" onClick={reset} className="zd-pill zd-pill--gold" style={{ cursor: 'pointer' }}>
        Retry
      </button>
    </div>
  );
}
