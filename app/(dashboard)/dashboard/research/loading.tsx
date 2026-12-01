import ModernLoader from '@/components/ui/ModernLoader';

export default function ResearchLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Loading 06 Research Lab...',
        'Syncing briefs & datasets...',
        'Almost ready...',
      ]}
    />
  );
}
