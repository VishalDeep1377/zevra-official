'use client';

export default function CommunityError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="zd-hero-banner">
      <div>
        <p className="zd-eyebrow">Community Notice</p>
        <h1 className="zd-page-title">Unable to load Community</h1>
      </div>
      <button
        type="button"
        onClick={reset}
        className="zd-pill"
        style={{
          cursor: 'pointer',
          background: 'rgba(16, 185, 129, 0.16)',
          borderColor: 'rgba(52, 211, 153, 0.45)',
          color: '#a7f3d0',
        }}
      >
        Retry
      </button>
    </div>
  );
}
