import ModernLoader from '@/components/ui/ModernLoader';

export default function SettingsLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Loading Account & Settings...',
        'Checking security & privacy...',
        'Almost ready...',
      ]}
    />
  );
}
