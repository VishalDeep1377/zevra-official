import ModernLoader from '@/components/ui/ModernLoader';

export default function DashboardLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Loading MY ZEVRA...',
        'Syncing active pillar modules...',
        'Preparing workspace...',
      ]}
    />
  );
}
