import ModernLoader from '@/components/ui/ModernLoader';

export default function AutomationLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Loading 07 Automation Studio...',
        'Preparing workflow triggers...',
        'Almost ready...',
      ]}
    />
  );
}
