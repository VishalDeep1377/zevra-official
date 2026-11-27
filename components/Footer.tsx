"use client";

import type { ReactNode } from "react";
import RisingLines from "./RisingLines";

/* ---------- data (edit these to match your site) ---------- */

type FooterLink = { label: string; href: string };

const explore: FooterLink[] = [
  { label: "Home", href: "#top" },
  { label: "About", href: "#about" },
  { label: "Events", href: "#activities" },
  { label: "Projects", href: "#focus" },
  { label: "Team", href: "#members" },
];

const community: FooterLink[] = [
  { label: "Join ZEVRA", href: "#join" },
  { label: "Workshops", href: "#activities" },
  { label: "Hackathons", href: "#activities" },
  { label: "Gallery", href: "#members" },
  { label: "Contact", href: "mailto:zevra.srm.official@gmail.com" },
];

const socials: { label: string; href: string; icon: ReactNode }[] = [
  {
    label: "GitHub",
    href: "https://github.com/",
    icon: (
      <>
        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
        <path d="M9 18c-4.51 2-5-2-7-2" />
      </>
    ),
  },
  {
    label: "LinkedIn",
    href: "https://linkedin.com/",
    icon: (
      <>
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </>
    ),
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/zevra._official/",
    icon: (
      <>
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </>
    ),
  },
  {
    label: "Email",
    href: "mailto:zevra.srm.official@gmail.com",
    icon: (
      <>
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </>
    ),
  },
];

/* ---------- globe mark (SVG, matches the logo) ---------- */

const nodes: [number, number][] = [
  [60, 14], [88, 28], [34, 30], [104, 56], [18, 58], [60, 44],
  [84, 70], [38, 72], [60, 98], [96, 90], [24, 92], [72, 20],
];

function GlobeMark() {
  return (
    <svg className="zf-globe" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <radialGradient id="zfGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd77a" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#ffd77a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="zfGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff1c1" />
          <stop offset="50%" stopColor="#f2b84b" />
          <stop offset="100%" stopColor="#a8701a" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="58" fill="url(#zfGlow)" />
      <g className="zf-globe__net" fill="none" stroke="url(#zfGold)" strokeWidth="0.7">
        <circle cx="60" cy="60" r="46" />
        <ellipse cx="60" cy="60" rx="46" ry="16" />
        <ellipse cx="60" cy="60" rx="46" ry="32" />
        <ellipse cx="60" cy="60" rx="16" ry="46" />
        <ellipse cx="60" cy="60" rx="32" ry="46" />
        <line x1="60" y1="14" x2="60" y2="106" />
        <line x1="14" y1="60" x2="106" y2="60" />
      </g>
      {nodes.map(([x, y], i) => (
        <circle
          key={i}
          className="zf-globe__node"
          cx={x}
          cy={y}
          r="1.9"
          fill="#ffe3a1"
          style={{ animationDelay: `${(i * 0.37).toFixed(2)}s` }}
        />
      ))}
      <ellipse
        className="zf-globe__ring"
        cx="60"
        cy="62"
        rx="58"
        ry="14"
        fill="none"
        stroke="url(#zfGold)"
        strokeWidth="2"
        transform="rotate(-12 60 62)"
      />
    </svg>
  );
}

/* ---------- footer ---------- */

export default function Footer() {
  const year = new Date().getFullYear();

  const toTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer className="zf" aria-labelledby="zf-brand">
      {/* Background Rising Lines animation */}
      <div className="zf__rising-wrap" aria-hidden="true">
        <RisingLines
          color="#d7ad62"
          secondaryColor="#4f8cff"
          accentColor="#ffd77a"
          lineCount={90}
          particleCount={30}
          speed={0.65}
          horizonGlow={true}
        />
        <div className="zf__rising-vignette" />
      </div>

      <div className="zf__glowline" aria-hidden="true" />
      <div className="zf__stars" aria-hidden="true" />

      <div className="zf__wrap">
        {/* CTA band */}
        <section className="zf__cta">
          <div>
            <h3 className="zf__cta-title">Build what&apos;s next with ZEVRA.</h3>
            <p className="zf__muted">
              Workshops, hackathons and real projects in AI &amp; software development.
            </p>
          </div>
          <a className="zf__btn" href="#join">
            Join the club <span aria-hidden="true">→</span>
          </a>
        </section>

        {/* main grid */}
        <div className="zf__grid">
          <div className="zf__brandcol">
            <div className="zf__brandrow">
              <GlobeMark />
              <div>
                <p id="zf-brand" className="zf__wordmark">ZEVRA</p>
                <p className="zf__tagline">Where intelligence evolves</p>
              </div>
            </div>

            <p className="zf__muted zf__about">
              AI &amp; Software Development Club of the Department of Computer
              Applications, SRMIST, Kattankulathur.
            </p>

            <ul className="zf__socials">
              {socials.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    aria-label={s.label}
                    target={s.href.startsWith("http") ? "_blank" : undefined}
                    rel={s.href.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="zf__social"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      {s.icon}
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav className="zf__col" aria-label="Explore">
            <h4 className="zf__heading">Explore</h4>
            <ul>
              {explore.map((l) => (
                <li key={l.label}>
                  <a className="zf__link" href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="zf__col" aria-label="Community">
            <h4 className="zf__heading">Community</h4>
            <ul>
              {community.map((l) => (
                <li key={l.label}>
                  <a className="zf__link" href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <address className="zf__col zf__address">
            <h4 className="zf__heading">Find us</h4>
            <p className="zf__muted">
              Department of Computer Applications<br />
              SRM Institute of Science and Technology<br />
              Kattankulathur, Chengalpattu<br />
              Tamil Nadu 603203
            </p>
            <a className="zf__link" href="mailto:zevra.srm.official@gmail.com">
              zevra.srm.official@gmail.com
            </a>
          </address>
        </div>

        {/* bottom bar */}
        <div className="zf__bottom">
          <p className="zf__muted">
            &copy; {year} ZEVRA. All rights reserved.
          </p>
          <div className="zf__legal">
            <a className="zf__link" href="/privacy">Privacy Policy</a>
            <a className="zf__link" href="/terms">Terms &amp; Conditions</a>
          </div>
          <p className="zf__muted zf__made">
            Crafted by the <span className="zf__gold">ZEVRA</span> dev team
          </p>
          <button type="button" className="zf__top" onClick={toTop} aria-label="Back to top">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m18 15-6-6-6 6" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}