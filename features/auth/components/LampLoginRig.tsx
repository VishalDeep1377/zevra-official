'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import SafeImage from '@/components/SafeImage';

export type LampAuthState = 'idle' | 'loading' | 'error' | 'success';
type LampTheme = 'warm' | 'cyber' | 'violet';

const THEMES: LampTheme[] = ['warm', 'cyber', 'violet'];
const DEFAULT_CORD_LENGTH = 95;

interface FireflySeed {
  id: number;
  size: number;
  duration: number;
  delay: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x3: number;
  y3: number;
  x4: number;
  y4: number;
}

interface LampLoginRigProps {
  children: ReactNode;
  authState?: LampAuthState;
  autoTurnOn?: boolean;
}

export default function LampLoginRig({
  children,
  authState = 'idle',
  autoTurnOn = false,
}: LampLoginRigProps) {
  const [themeIndex, setThemeIndex] = useState<number>(autoTurnOn ? 0 : -1);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [mounted, setMounted] = useState(false);

  const isOn = themeIndex >= 0;
  const activeTheme: LampTheme = isOn ? THEMES[themeIndex] ?? 'warm' : 'warm';

  const sceneRef = useRef<HTMLDivElement>(null);
  const lampHeadRef = useRef<HTMLDivElement>(null);
  const lightBeamRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const stringPathRef = useRef<SVGPathElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const springRafRef = useRef<number | null>(null);
  const mouseRafRef = useRef<number | null>(null);
  const pointerPosRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    moved: false,
  });

  const isOnRef = useRef(isOn);
  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    isOnRef.current = isOn;
  }, [isOn]);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced || autoTurnOn) {
        setThemeIndex((prev) => (prev < 0 ? 0 : prev));
      }
    }
  }, [autoTurnOn]);

  // Keep lamp ON when auth error or loading occurs
  useEffect(() => {
    if (authState === 'error' || authState === 'loading' || authState === 'success') {
      setThemeIndex((prev) => (prev < 0 ? 0 : prev));
    }
  }, [authState]);

  // Procedural Web Audio API synthesizer (safe try/catch inside user gestures)
  const playSound = useCallback((type: 'pull' | 'switch' | 'tap' | 'success', nextOn?: boolean) => {
    if (!soundEnabledRef.current) return;
    try {
      if (!audioCtxRef.current && typeof window !== 'undefined') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          audioCtxRef.current = new AudioCtx();
        }
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const now = ctx.currentTime;
      if (type === 'pull') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.05);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (type === 'switch') {
        const active = nextOn ?? isOnRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(active ? 1200 : 700, now);
        osc.frequency.exponentialRampToValueAtTime(active ? 300 : 200, now + 0.06);
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.07);

        if (active) {
          const humOsc = ctx.createOscillator();
          const humGain = ctx.createGain();
          humOsc.type = 'sine';
          humOsc.frequency.setValueAtTime(120, now);
          humGain.gain.setValueAtTime(0.1, now);
          humGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          humOsc.connect(humGain);
          humGain.connect(ctx.destination);
          humOsc.start(now);
          humOsc.stop(now + 0.25);
        }
      } else if (type === 'tap') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(540, now);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.04);
      } else if (type === 'success') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.08);
          gain.gain.setValueAtTime(0, now + i * 0.08);
          gain.gain.linearRampToValueAtTime(0.16, now + i * 0.08 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.4);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.08);
          osc.stop(now + i * 0.08 + 0.45);
        });
      }
    } catch {
      // Ignore Web Audio autoplay or hardware errors
    }
  }, []);

  useEffect(() => {
    if (authState === 'success') {
      playSound('success');
    }
  }, [authState, playSound]);

  // SVG Bezier cord update
  const updateStringVisual = useCallback((x: number, y: number) => {
    if (stringPathRef.current) {
      stringPathRef.current.setAttribute(
        'd',
        `M 0 0 Q ${x * 0.3} ${(DEFAULT_CORD_LENGTH + y) * 0.5} ${x} ${DEFAULT_CORD_LENGTH + y}`
      );
    }
    if (handleRef.current) {
      handleRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  }, []);

  // Damped harmonic oscillator recoil (Hooke's Law)
  const startSpringPhysics = useCallback(
    (initialX: number, initialY: number) => {
      if (springRafRef.current !== null) {
        cancelAnimationFrame(springRafRef.current);
      }

      let x = initialX;
      let y = initialY;
      let vx = 0;
      let vy = 0;
      const stiffness = 0.16;
      const damping = 0.78;

      const step = () => {
        const ax = -stiffness * x;
        const ay = -stiffness * y;

        vx = (vx + ax) * damping;
        vy = (vy + ay) * damping;

        x += vx;
        y += vy;

        updateStringVisual(x, y);

        if (
          Math.abs(x) > 0.1 ||
          Math.abs(y) > 0.1 ||
          Math.abs(vx) > 0.1 ||
          Math.abs(vy) > 0.1
        ) {
          springRafRef.current = requestAnimationFrame(step);
        } else {
          updateStringVisual(0, 0);
          springRafRef.current = null;
        }
      };

      springRafRef.current = requestAnimationFrame(step);
    },
    [updateStringVisual]
  );

  // Cycle: OFF -> Warm Gold -> Cyber Cyan -> Electric Violet -> OFF
  const triggerPullAction = useCallback(() => {
    setThemeIndex((prev) => {
      const next = prev + 1 >= THEMES.length ? -1 : prev + 1;
      playSound('switch', next >= 0);
      return next;
    });
  }, [playSound]);

  // Ensure lamp turns ON (used when focusing/autofilling inputs)
  const ensureLampOn = useCallback(() => {
    setThemeIndex((prev) => {
      if (prev >= 0) return prev;
      playSound('switch', true);
      return 0;
    });
  }, [playSound]);

  // Pointer drag + click/tap on pull cord
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (springRafRef.current !== null) {
      cancelAnimationFrame(springRafRef.current);
      springRafRef.current = null;
    }
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      curX: 0,
      curY: 0,
      moved: false,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    playSound('pull');
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const rawDx = (e.clientX - dragRef.current.startX) * 0.35;
    const rawDy = Math.max(0, e.clientY - dragRef.current.startY) * 0.75;
    const curX = Math.max(-40, Math.min(40, rawDx));
    const curY = Math.min(180, rawDy);

    if (Math.abs(curX) > 4 || curY > 4) {
      dragRef.current.moved = true;
    }
    dragRef.current.curX = curX;
    dragRef.current.curY = curY;
    updateStringVisual(curX, curY);
  };

  const onPointerUp = () => {
    if (!dragRef.current.active) return;
    const { curX, curY, moved } = dragRef.current;
    dragRef.current.active = false;
    setIsDragging(false);

    // Trigger on pull distance (> 35px) OR simple click/tap (!moved)
    if (curY > 35 || !moved) {
      triggerPullAction();
      startSpringPhysics(curX, !moved ? 36 : curY);
    } else {
      startSpringPhysics(curX, curY);
    }
  };

  const onHandleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerPullAction();
      startSpringPhysics(0, 45);
    }
  };

  const onShadeClick = () => {
    triggerPullAction();
    startSpringPhysics(0, 36);
  };

  // 3D parallax lamp head & specular card glow
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const tick = () => {
      const innerWidth = window.innerWidth || 1920;
      const normX = (pointerPosRef.current.x / innerWidth - 0.5) * 2;

      if (lampHeadRef.current && lightBeamRef.current) {
        const rotateZ = normX * 4.5;
        const skewX = normX * 2;
        lampHeadRef.current.style.transform = `translate3d(0,0,0) rotate(${rotateZ}deg) skewX(${skewX}deg)`;
        lightBeamRef.current.style.transform = `translate3d(${normX * 12}px, 0, 0) rotate(${rotateZ * 0.7}deg)`;
      }

      if (cardRef.current) {
        const rect = cardRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const cardX = ((pointerPosRef.current.x - rect.left) / rect.width) * 100;
          const cardY = ((pointerPosRef.current.y - rect.top) / rect.height) * 100;
          cardRef.current.style.setProperty('--mouse-x', `${cardX}%`);
          cardRef.current.style.setProperty('--mouse-y', `${cardY}%`);
        }
      }

      mouseRafRef.current = null;
    };

    const handleMouseMove = (e: MouseEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
      if (mouseRafRef.current === null) {
        mouseRafRef.current = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (mouseRafRef.current !== null) {
        cancelAnimationFrame(mouseRafRef.current);
      }
      if (springRafRef.current !== null) {
        cancelAnimationFrame(springRafRef.current);
      }
    };
  }, []);

  // Client-only firefly seeds (avoids SSR hydration mismatch)
  const fireflies = useMemo<FireflySeed[]>(() => {
    if (!mounted || !isOn) return [];
    return Array.from({ length: 18 }, (_, id) => ({
      id,
      size: Math.random() * 3 + 3,
      duration: Math.random() * 20 + 20,
      delay: -(Math.random() * 15),
      x1: Math.random() * 100,
      y1: Math.random() * 100,
      x2: Math.random() * 100,
      y2: Math.random() * 100,
      x3: Math.random() * 100,
      y3: Math.random() * 100,
      x4: Math.random() * 100,
      y4: Math.random() * 100,
    }));
  }, [mounted, isOn]);

  return (
    <div
      ref={sceneRef}
      className={`za-lamp-scene${isOn ? ' is-on' : ''}`}
      data-lamp={isOn ? 'on' : 'off'}
      data-lamp-theme={activeTheme}
      data-lamp-state={authState}
    >
      {/* Night Sky Window Backdrop */}
      <div className="za-lamp-night-sky" aria-hidden="true">
        <div className="za-lamp-stars" />
        <div className="za-lamp-window">
          <div className="za-lamp-window-frame" />
        </div>
      </div>

      {/* Room Ambient Light & Fireflies */}
      <div className="za-lamp-room-light" aria-hidden="true" />
      <div className="za-lamp-fireflies" aria-hidden="true">
        {fireflies.map((f) => (
          <span
            key={f.id}
            className="za-lamp-firefly"
            style={
              {
                width: `${f.size}px`,
                height: `${f.size}px`,
                '--duration': `${f.duration}s`,
                '--delay': `${f.delay}s`,
                '--x1': `${f.x1}vw`,
                '--y1': `${f.y1}vh`,
                '--x2': `${f.x2}vw`,
                '--y2': `${f.y2}vh`,
                '--x3': `${f.x3}vw`,
                '--y3': `${f.y3}vh`,
                '--x4': `${f.x4}vw`,
                '--y4': `${f.y4}vh`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Top Navigation & Sound Controls (always visible in OFF and ON states) */}
      <header className="za-lamp-topbar">
        <Link href="/" className="za-lamp-brand" aria-label="ZEVRA Home">
          <SafeImage
            src="/brand/zevra-z-mark.png"
            alt="ZEVRA"
            className="za-brand__mark"
            fallback={<span className="nav__mark nav__mark--text">Z</span>}
          />
          <span className="za-brand__name">ZEVRA</span>
          <span className="za-lamp-back">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Home</span>
          </span>
        </Link>

        <button
          type="button"
          className="za-lamp-sound-btn"
          aria-label={soundEnabled ? 'Mute lamp sound effects' : 'Enable lamp sound effects'}
          title={soundEnabled ? 'Sound Effects: ON' : 'Sound Effects: OFF'}
          onClick={() => {
            const next = !soundEnabled;
            setSoundEnabled(next);
            soundEnabledRef.current = next;
            if (next) playSound('tap');
          }}
        >
          {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </header>

      {/* Left Stage: Interactive Desk Lamp Rig */}
      <section className="za-lamp-stage" aria-label="Interactive lamp light switch">
        <div className="za-lamp-rig">
          <div className="za-lamp-hint" aria-hidden="true">
            Pull the cord or click to illuminate ZEVRA
          </div>

          <div className="za-lamp-glow" aria-hidden="true" />
          <div className="za-lamp-finial" aria-hidden="true" />

          <div
            ref={lampHeadRef}
            className="za-lamp-head"
            onClick={onShadeClick}
            title="Click to toggle lamp"
          >
            <div className="za-lamp-bulb" />
          </div>

          <div ref={lightBeamRef} className="za-lamp-beam" aria-hidden="true" />

          <div className="za-lamp-neck" aria-hidden="true" />
          <div className="za-lamp-stem" aria-hidden="true" />
          <div className="za-lamp-joint" aria-hidden="true" />
          <div className="za-lamp-base" aria-hidden="true">
            <div className="za-lamp-base-ridge" />
          </div>
          <div className="za-lamp-desk" aria-hidden="true" />

          <svg className="za-lamp-cord-svg" aria-hidden="true">
            <path ref={stringPathRef} d={`M 0 0 L 0 ${DEFAULT_CORD_LENGTH}`} />
          </svg>

          <div
            ref={handleRef}
            role="switch"
            tabIndex={0}
            aria-checked={isOn}
            aria-label="Toggle lamp to reveal sign in form"
            className={`za-lamp-handle${isDragging ? ' is-dragging' : ''}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onHandleKeyDown}
          >
            <div className="za-lamp-handle-bead" />
          </div>
        </div>
      </section>

      {/* Right Stage: Illuminated ZEVRA Auth Card */}
      <section className="za-lamp-card-col" onFocusCapture={ensureLampOn}>
        <div ref={cardRef} className="za-lamp-card-wrap">
          <div className="za-lamp-card-glow" aria-hidden="true" />
          <div className="za-lamp-card-rim" aria-hidden="true" />
          <div className="za-lamp-card-inner">{children}</div>
        </div>
      </section>
    </div>
  );
}
