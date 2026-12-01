import ModernLoader from '@/components/ui/ModernLoader';

export default function LearningLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Loading 03 Learning Academy...',
        'Preparing study modules...',
        'Almost ready...',
      ]}
    />
  );
}
