import ModernLoader from '@/components/ui/ModernLoader';

export default function DevelopmentLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Loading 04 Code Studio...',
        'Initializing builder tools...',
        'Almost ready...',
      ]}
    />
  );
}
