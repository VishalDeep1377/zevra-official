import ModernLoader from '@/components/ui/ModernLoader';

export default function IntelligenceLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Warming AI Command Center...',
        'Loading threads & memory...',
        'Almost ready...',
      ]}
    />
  );
}
