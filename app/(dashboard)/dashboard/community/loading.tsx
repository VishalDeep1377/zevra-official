import ModernLoader from '@/components/ui/ModernLoader';

export default function CommunityLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Loading 08 ZEVRA Community...',
        'Syncing Pulse, Squads & Arena...',
        'Almost ready...',
      ]}
    />
  );
}
