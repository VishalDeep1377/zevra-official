# ZEVRA Build & Upgrade Log (November 27, 2026)

This document records every architectural, UI, security, and PWA upgrade completed in this session.

---

## 1. Interactive Animated Lamp Auth Experience (`/login` & `/signup`)
- **Components:** `features/auth/components/LampLoginRig.tsx`, `features/auth/AuthShell.tsx`
- **Styling:** Strictly scoped `.za-lamp-*` and `[data-lamp="on"|"off"]` styles in `app/(auth)/auth.css` (zero global CSS resets).
- **Features:**
  - Interactive desk lamp with damped harmonic spring-physics SVG pull-cord, 3 lighting moods (ZEVRA Gold, Electric Blue, Violet), mouse-parallax tilt, floating fireflies, and procedural Web Audio synthesizer with mute toggle.
  - Supports pointer drag, click/tap, keyboard (`Enter`/`Space` with `role="switch"`), `prefers-reduced-motion`, URL query auto-on, and reactive filament states (`loading`, `error`, `success`).
  - Preserved 100% of `/api/auth/*`, Zod validation, honeypots, Cloudflare Turnstile, Upstash rate limiting, and Google OAuth.

---

## 2. Advance++ Mobile App Drawer & Desktop Nav Polish (`components/Nav.tsx`)
- **Portal Rendering:** `.nav-drawer__scrim` and `.nav-drawer` render into `document.body` via `createPortal` so `<header>` `backdrop-filter` never clips `100dvh`.
- **Spatial Obsidian Bento + Specular Gold:** Multi-layered obsidian glass, drifting gold/sapphire ambient light leaks, 2.5% `feTurbulence` anodized grain, circular gold-halo logo, pulsing `SRMIST · LIVE` badge, and iOS-safe (`16px`) search filter with `⌘K` hint.
- **Asymmetric Bento Grid + Ecosystem Strip:** `01 About` hero card, 2-column `02 Focus Areas` / `03 Activities` split, `04 Identity` / `05 Vision` rows, edge-faded horizontal `ECOSYSTEM` strip (`data-no-drawer-drag`), and brushed-gold bottom action dock.
- **Motion & Gestures:** `gsap.context()` staggered entrance and `0.26s` exit choreography, `@use-gesture/react` `useDrag` horizontal swipe-to-close, `IntersectionObserver` scroll-spy, and focus restoration.

---

## 3. MY ZEVRA Liquid Glass Cockpit (`/dashboard`)
- **Server Deduplication:** Added `lib/dashboard/context.ts` using React `cache()` so `layout.tsx` and `page.tsx` share a single per-request `getUser()` + `profiles` + `workspaces` fetch.
- **Silk Aurora Refraction & Crystal Surfaces (`app/(dashboard)/dashboard.css`):** Full-viewport diagonal gold & sapphire SVG silk ribbons in `.zd-aurora-bg`, beveled `.zd-glass` cards with pointer-tracking sheen, and hidden OS scrollbars.
- **Collapsible 2×4 Slide-Door (`features/dashboard/SidebarNav.tsx`):** Defaults to `172px` compact 2×4 tile dock (`01`–`08` with `position: fixed` portaled tooltips) and expands to `268px` bright Liquid Glass pillar tiles (`localStorage` persisted).
- **Command Hub (`features/dashboard/DashboardHomeClient.tsx` & `ActiveJourneyHub.tsx`):** Welcome header, Current Workspace strip, 8-step connected stepper + OS Mini-Window (`Mini Files`, `AI Chat / Command log`, `Pipeline build` bars, morphing `Visual analytics` chart), full-bleed `/videos/zevra-core.mp4` showcase, and `RECENT METRICS & PIPELINE` dock.
- **Boot Reveal & Palette:** `SpatialBootIntro.tsx` (once per session via `sessionStorage`) and `CommandPalette.tsx` (`Cmd/Ctrl + K`).

---

## 4. Landing Page, Footer, Legal Pages & PWA
- **3D Official ZEVRA Emblem (`components/ZevraLogo3D.tsx`):** Interactive 60fps `<canvas>` geodesic sphere + Z-split orbital ring + metallic `ZEVRA` vector wordmark mounted in `#identity` (`components/Sections.tsx`).
- **Footer & DomeGallery Fixes (`components/Footer.tsx`, `components/Sections.tsx`):** Wired verified Instagram (`@zevra._official`), `mailto:zevra.srm.official@gmail.com`, in-page section anchors (`#members` for Gallery), mobile-responsive `DomeGallery` sizing, and removed purple gradients + em dashes.
- **Legal Pages:** Created `/privacy` (`app/privacy/page.tsx`) and `/terms` (`app/terms/page.tsx`), linked in `Footer.tsx`.
- **PWA Support:** Added `app/manifest.ts`, `public/sw.js`, `public/icons/{icon-192,icon-512,apple-touch-icon}.png`, `app/layout.tsx` PWA metadata, and `components/InstallAppButton.tsx` in `components/Hero.tsx`.
