import ModernLoader from '@/components/ui/ModernLoader';

export default function VaultLoading() {
  return (
    <ModernLoader
      variant="inline"
      words={[
        'Unlocking Knowledge Vault...',
        'Syncing saved artifacts & quota...',
        'Almost ready...',
      ]}
    />
  );
}
