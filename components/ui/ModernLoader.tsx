'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import TypeAnimation from './TypeAnimation';
import './modern-loader.css';

interface Segment {
  width: number;
  tone: 'slate' | 'teal' | 'blue' | 'gold' | 'rose';
  isCircle: boolean;
}

interface LoaderLine {
  id: number;
  indent: boolean;
  extraGap: boolean;
  segments: Segment[];
}

export interface ModernLoaderProps {
  words?: string[];
  variant?: 'fullscreen' | 'inline' | 'compact';
  leaving?: boolean;
  onSkip?: () => void;
}

const TONES: Segment['tone'][] = ['rose', 'blue', 'teal', 'slate', 'gold'];

// Deterministic-looking initial lines with pseudo-random variety to avoid SSR hydration mismatches
function buildLine(id: number): LoaderLine {
  const segCount = ((id * 7 + 3) % 4) + 1;
  const indent = id % 4 === 2;
  const extraGap = id > 0 && id % 4 === 0;
  const segments: Segment[] = Array.from({ length: segCount }, (_, sIdx) => {
    const seed = id * 13 + sIdx * 17;
    return {
      width: 48 + ((seed * 29) % 72),
      tone: TONES[(seed + sIdx) % TONES.length],
      isCircle: sIdx === 0 && seed % 7 === 0,
    };
  });
  return { id, indent, extraGap, segments };
}

const INITIAL_LINES: LoaderLine[] = Array.from({ length: 18 }, (_, i) => buildLine(i));

export default function ModernLoader({
  words = ['Setting things up...', 'Initializing modules...', 'Almost ready...'],
  variant = 'inline',
  leaving = false,
  onSkip,
}: ModernLoaderProps) {
  const [lines, setLines] = useState<LoaderLine[]>(INITIAL_LINES);
  const [visibleCount, setVisibleCount] = useState(4);
  const [cursorOn, setCursorOn] = useState(true);
  const bodyRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(INITIAL_LINES.length);

  const appendBatch = useCallback(() => {
    const batch: LoaderLine[] = [];
    for (let i = 0; i < 12; i++) {
      batch.push(buildLine(nextIdRef.current++));
    }
    setLines((prev) => {
      const merged = [...prev, ...batch];
      return merged.length > 60 ? merged.slice(merged.length - 40) : merged;
    });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setVisibleCount((prev) => {
        const next = prev + 1;
        if (next >= lines.length - 4) {
          appendBatch();
        }
        return next;
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [lines.length, appendBatch]);

  useEffect(() => {
    const blink = window.setInterval(() => setCursorOn((c) => !c), 520);
    return () => window.clearInterval(blink);
  }, []);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [visibleCount, lines.length]);

  const displayed = lines.slice(Math.max(0, visibleCount - 9), visibleCount);
  const nextLine = lines[visibleCount];

  return (
    <div
      className={`zml-wrap zml-wrap--${variant}${leaving ? ' is-leaving' : ''}`}
      role="status"
      aria-label="Loading content"
    >
      {variant === 'fullscreen' && onSkip && (
        <button type="button" className="zml-skip" onClick={onSkip}>
          Skip →
        </button>
      )}

      <div className="zml-card">
        <div className="zml-head">
          <div className="zml-dots" aria-hidden="true">
            <span className="zml-dot zml-dot--red" />
            <span className="zml-dot zml-dot--yellow" />
            <span className="zml-dot zml-dot--green" />
          </div>
          <div className="zml-status">
            <TypeAnimation words={words} />
          </div>
          <div style={{ width: 34 }} aria-hidden="true" />
        </div>

        <div ref={bodyRef} className="zml-body" aria-hidden="true">
          {displayed.map((line) => (
            <div
              key={line.id}
              className={`zml-line${line.indent ? ' zml-line--indent' : ''}${line.extraGap ? ' zml-line--gap' : ''}`}
            >
              {line.segments.map((seg, idx) =>
                seg.isCircle ? (
                  <span key={idx} className={`zml-seg-circle zml-tone--${seg.tone}`} />
                ) : (
                  <span
                    key={idx}
                    className={`zml-seg-pill zml-tone--${seg.tone}`}
                    style={{ width: `${seg.width}px` }}
                  />
                )
              )}
            </div>
          ))}

          <div
            className={`zml-cursor-row${nextLine?.indent ? ' zml-cursor-row--indent' : ''}`}
          >
            <span className={`zml-cursor${cursorOn ? '' : ' is-off'}`} />
          </div>
        </div>
      </div>
    </div>
  );
}
