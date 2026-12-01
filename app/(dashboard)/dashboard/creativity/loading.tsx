import ModernLoader from '@/components/ui/ModernLoader';

export default function CreativityLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Loading 05 Creative Studio...',
        'Preparing design workspace...',
        'Almost ready...',
      ]}
    />
  );
}
