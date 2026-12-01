'use client';

import { useEffect, useState } from 'react';

interface TypeAnimationProps {
  words: string[];
  typingSpeed?: number;
  deletingSpeed?: number;
  pauseDuration?: number;
  className?: string;
}

export default function TypeAnimation({
  words,
  typingSpeed = 58,
  deletingSpeed = 34,
  pauseDuration = 1400,
  className = '',
}: TypeAnimationProps) {
  const safeWords = words.length > 0 ? words : ['Setting things up...'];
  const [wordIdx, setWordIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const current = safeWords[wordIdx % safeWords.length];
    let delay = deleting ? deletingSpeed : typingSpeed;

    if (!deleting && charIdx === current.length) {
      delay = pauseDuration;
    } else if (deleting && charIdx === 0) {
      delay = 180;
    }

    const timer = window.setTimeout(() => {
      if (!deleting) {
        if (charIdx < current.length) {
          setCharIdx((c) => c + 1);
        } else {
          setDeleting(true);
        }
      } else if (charIdx > 0) {
        setCharIdx((c) => c - 1);
      } else {
        setDeleting(false);
        setWordIdx((w) => (w + 1) % safeWords.length);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [charIdx, deleting, wordIdx, safeWords, typingSpeed, deletingSpeed, pauseDuration]);

  const text = safeWords[wordIdx % safeWords.length].slice(0, charIdx);

  return (
    <span className={className} aria-live="polite">
      {text}
    </span>
  );
}
