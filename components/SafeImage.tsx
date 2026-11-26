"use client";
import { useEffect, useRef, useState } from "react";

type Props = { src: string; alt: string; className?: string; fallback: React.ReactNode };

/** Renders the real asset when present; otherwise a labelled slot. Never fabricates artwork. */
export default function SafeImage({ src, alt, className, fallback }: Props) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);

  // A missing file can fail before React hydrates, so onError never fires; check on mount too.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (failed) return <>{fallback}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}
