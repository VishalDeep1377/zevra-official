'use client';

import { useCallback, useEffect, useState } from 'react';
import ModernLoader from '@/components/ui/ModernLoader';

const ENTRY_STORAGE_KEY = 'zevra_entry_loaded';
const DISPLAY_MS = 1800;
const FADE_MS = 320;

export default function SiteEntryLoader() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const dismiss = useCallback(() => {
    setLeaving(true);
    window.setTimeout(() => {
      setVisible(false);
    }, FADE_MS);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    try {
      if (window.sessionStorage.getItem(ENTRY_STORAGE_KEY) === '1') {
        return;
      }
      window.sessionStorage.setItem(ENTRY_STORAGE_KEY, '1');
      setVisible(true);
    } catch {
      return;
    }

    const timer = window.setTimeout(dismiss, DISPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [dismiss]);

  if (!visible) return null;

  return (
    <ModernLoader
      variant="fullscreen"
      leaving={leaving}
      onSkip={dismiss}
      words={[
        'Booting ZEVRA OS...',
        'Initializing 8 AI pillars...',
        'Where intelligence evolves.',
      ]}
    />
  );
}
