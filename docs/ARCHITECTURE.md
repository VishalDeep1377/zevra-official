# ZEVRA — Technical Architecture & Design System

## 1. Architecture Overview

ZEVRA Website is engineered with **Next.js 15 (App Router)** and **React 19**, prioritizing performance, visual impact, and standard-compliant maintainability.

```
zevra-website/
├── .github/workflows/      # Automated CI pipelines
│   └── ci.yml              # Lint and build verification
├── app/                    # Next.js App Router root
│   ├── globals.css         # Global design tokens and core styling
│   ├── layout.tsx          # Root HTML layout and metadata configuration
│   └── page.tsx            # Main landing page entry point
├── components/             # Reusable UI & WebGL shader components
│   ├── Footer.tsx          # Multi-column footer with Rising Lines
│   ├── GradientASCII.tsx   # ASCII matrix backdrop
│   ├── Hero.tsx            # Video background hero with typography veil
│   ├── HoloMosaic.tsx      # Holographic interactive mosaic
│   ├── LaserFlow.tsx       # Directional laser WebGL shader
│   ├── Nav.tsx             # Responsive header navigation
│   ├── NetworkGlobe.tsx    # 3D Fibonacci network sphere
│   ├── SafeImage.tsx       # Next.js image wrapper with graceful fallback
│   ├── Sections.tsx        # Landing page sections orchestrator
│   ├── ShaderCard.tsx      # 60fps WebGL luminous flame card
│   └── wordmark.tsx        # Vector wordmark component
├── docs/                   # Developer documentation & roadmap
├── lib/                    # Configuration and static data
│   └── config.ts           # Club activities, identity artifacts, endpoints
├── public/                 # Static assets
│   ├── brand/              # Logos and marks
│   ├── images/             # Posters and artifact captures
│   └── videos/             # Hero intro video files
├── next.config.mjs         # Next.js runtime configuration
├── package.json            # Scripts & dependencies
└── tsconfig.json           # Strict TypeScript configuration
```

---

## 2. Design System & CSS Philosophy

- **Zero-Tailwind Architecture**: All styles are written in pure modern CSS using custom properties (`var(--navy)`, `var(--gold)`, etc.), keeping CSS bundle sizes minimal and avoiding build-time compiler dependencies.
- **Color Tokens**:
  - Deep Space Black: `#020205`, `#030303`
  - Midnight Navy: `#070d1c`, `#0a0b12`
  - ZEVRA Gold: `#f2b84b`, `#ffd77a`, `#d7ad62`
  - Electric Cyber Blue: `#38bdf8`, `#4f8cff`, `#1e3fd8`
  - Violet Accents: `#9333ea`, `#c084fc`

---

## 3. WebGL & Shader Engineering

1. **Context Management**: All WebGL canvases employ `ResizeObserver`, device pixel ratio clamping (`Math.min(devicePixelRatio, 2)`), and cleanup handlers on unmount.
2. **Motion Preference**: Every shader checks `window.matchMedia('(prefers-reduced-motion: reduce)')` to freeze intense animations for accessibility compliance.
3. **Hardware Acceleration**: Canvas elements are placed on their own compositing layers using `transform: translateZ(0)` and `isolation: isolate`.
