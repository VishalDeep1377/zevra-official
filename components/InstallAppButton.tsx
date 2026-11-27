"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register service worker for PWA installability
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent || "";
    const iosDevice = /iPad|iPhone|iPod/.test(ua) && !("MSStream" in window);
    setIsIos(iosDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }

    setShowGuide(true);
  }

  return (
    <>
      <button
        type="button"
        className="btn btn--ghost hero__install-btn"
        onClick={handleInstallClick}
        aria-label="Install ZEVRA app"
      >
        <Download size={16} aria-hidden="true" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="pwa-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div className="pwa-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pwa-modal__head">
              <h3 id="pwa-install-title">Install ZEVRA App</h3>
              <button
                type="button"
                className="pwa-modal__close"
                aria-label="Close install instructions"
                onClick={() => setShowGuide(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {isIos ? (
              <p className="pwa-modal__body">
                In Safari, tap the{" "}
                <span className="pwa-modal__inline-icon">
                  <Share size={14} aria-hidden="true" /> Share
                </span>{" "}
                button at the bottom of your screen, then choose{" "}
                <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p className="pwa-modal__body">
                Open your browser menu and select <strong>Install app</strong> or{" "}
                <strong>Add to Home screen</strong> to launch ZEVRA directly from your device.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
