import ModernLoader from '@/components/ui/ModernLoader';

export default function PublicProfileLoading() {
  return (
    <div style={{ minHeight: '100dvh', background: '#03050a', display: 'grid', placeItems: 'center' }}>
      <ModernLoader
        variant="inline"
        words={[
          'Loading ZEVRA Member Card...',
          'Fetching 52-week streak...',
          'Almost ready...',
        ]}
      />
    </div>
  );
}
