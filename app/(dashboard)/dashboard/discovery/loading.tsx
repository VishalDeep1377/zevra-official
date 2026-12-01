import ModernLoader from '@/components/ui/ModernLoader';

export default function DiscoveryLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Initializing 7-Agent Tool Finder...',
        'Loading verified AI catalog...',
        'Almost ready...',
      ]}
    />
  );
}
