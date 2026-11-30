"use client";
import { useEffect, useRef, useState } from "react";
import InstallAppButton from "./InstallAppButton";

export default function Hero() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [shouldPlayVideo, setShouldPlayVideo] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isDesktop = window.matchMedia("(min-width: 769px)").matches;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isDesktop && !prefersReduced) {
      setShouldPlayVideo(true);
    }
  }, []);

  useEffect(() => {
    if (!shouldPlayVideo) return;
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.play()?.catch(() => setVideoFailed(true));
  }, [shouldPlayVideo]);

  return (
    <section id="top" className="hero" aria-label="ZEVRA">
      <div className="hero__poster" style={{ backgroundImage: "url('/images/zevra-poster.jpg')" }} aria-hidden="true" />
      {shouldPlayVideo && !videoFailed && (
        <video
          ref={videoRef}
          className="hero__video"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/images/zevra-poster.jpg"
          aria-hidden="true"
          tabIndex={-1}
          disablePictureInPicture
          disableRemotePlayback
          onError={() => setVideoFailed(true)}
        >
          <source src="/videos/zevra-intro.mp4" type="video/mp4" />
        </video>
      )}
      <div className="hero__veil" aria-hidden="true" />

      <div className="hero__content">
        <p className="hero__wordmark" aria-label="ZEVRA">ZEVRA</p>

        <h1 className="hero__title">
          Where Intelligence <span className="gold-text">Evolves.</span>
        </h1>
        <p className="hero__sub">Explore. Learn. Build. Create. Collaborate.</p>

        <div className="hero__actions">
          <a href="#join" className="btn btn--gold">Join ZEVRA</a>
          <a href="#activities" className="btn btn--ghost">Explore activities</a>
          <InstallAppButton />
        </div>
      </div>

      <a href="#about" className="hero__scroll" aria-label="Scroll to content">
        <span>Scroll</span><i />
      </a>
    </section>
  );
}
