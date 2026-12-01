import ModernLoader from '@/components/ui/ModernLoader';

export default function ProfileLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Loading Builder Profile...',
        'Syncing 52-week proof of work...',
        'Almost ready...',
      ]}
    />
  );
}
