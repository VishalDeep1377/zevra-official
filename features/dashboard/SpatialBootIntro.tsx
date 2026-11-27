'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import SafeImage from '@/components/SafeImage';

const BOOT_STORAGE_KEY = 'zevra_os_booted';

export default function SpatialBootIntro() {
  const [visible, setVisible] = useState(false);
  const veilRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    try {
      if (window.sessionStorage.getItem(BOOT_STORAGE_KEY) === '1') {
        return;
      }
      window.sessionStorage.setItem(BOOT_STORAGE_KEY, '1');
      setVisible(true);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!visible || !veilRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          setVisible(false);
        },
      });

      tl.fromTo(
        '.zd-boot__emblem',
        { scale: 0.72, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.45, ease: 'power3.out' }
      )
        .fromTo(
          '.zd-boot__wordmark',
          { opacity: 0, y: 10, letterSpacing: '0.45em' },
          { opacity: 1, y: 0, letterSpacing: '0.32em', duration: 0.4, ease: 'power3.out' },
          '-=0.2'
        )
        .fromTo(
          '.zd-boot__sub',
          { opacity: 0 },
          { opacity: 0.85, duration: 0.3, ease: 'power2.out' },
          '-=0.15'
        )
        .to(
          veilRef.current,
          { opacity: 0, duration: 0.4, delay: 0.2, ease: 'power2.inOut' }
        );
    }, veilRef);

    return () => ctx.revert();
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      ref={veilRef}
      className="zd-boot-veil"
      role="status"
      aria-label="Initializing MY ZEVRA Workspace"
      onClick={() => setVisible(false)}
    >
      <div className="zd-boot__center">
        <div className="zd-boot__emblem">
          <div className="zd-boot__ring" aria-hidden="true" />
          <SafeImage
            src="/brand/zevra-z-mark.png"
            alt="ZEVRA"
            className="zd-boot__logo"
            fallback={<span className="nav__mark--text">Z</span>}
          />
        </div>
        <p className="zd-boot__wordmark">ZEVRA</p>
        <p className="zd-boot__sub">— WHERE INTELLIGENCE EVOLVES —</p>
        <span className="zd-boot__skip">Click anywhere to skip</span>
      </div>
    </div>
  );
}
