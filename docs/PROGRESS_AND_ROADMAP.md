# ZEVRA — Progress, Changelog & Roadmap

## 1. Project Overview & Current Status

This repository contains the production landing page and frontend foundation for **ZEVRA AI & Software Development Club** (Department of Computer Applications, SRMIST Kattankulathur).

- **Current Build Status**: Passing (`exit code 0` on `next build` & `tsc --noEmit`).
- **Core Stack**: Next.js 15.1.6, React 19, TypeScript 5.7, Pure CSS (No Tailwind).

---

## 2. Completed Milestones & Architectural Progress

### Phase 1: Visual Identity & Hero Section
- [x] **Cinematic Background Video Integration**:
  - Direct HTML5 `<video>` autoplay with smooth CSS `@keyframes videoFade` animation (0.4s delay, 1.4s ease).
  - High-res poster fallback (`/images/zevra-poster.jpg`) and secondary video source (`/videos/zevra-intro1.mp4`).
  - Balanced multi-tier veil allowing the golden network globe to shine at full resolution while keeping typography crisp.
  - Glassmorphic club pill (`AI & SOFTWARE DEVELOPMENT CLUB`) with animated pulsing indicator.

### Phase 2: Ambient Background Effects & React Bits Integration
- [x] **HoloMosaic Integration (`components/HoloMosaic.tsx`)**:
  - Interactive WebGL holographic grid with ripple, tilt, and metallic sheen behind the `#join` CTA section.
  - Multi-stop radial vignette for edge dissolution.
- [x] **GradientASCII Integration (`components/GradientASCII.tsx`)**:
  - Interactive ASCII matrix rendering soft gradient horizons behind text sections (`#about`, `#activities`, `.sec--event`, `#vision`).
- [x] **Interactive Network Globe (`components/NetworkGlobe.tsx`)**:
  - Fibonacci sphere with 160 interconnected nodes, traveling deploy pulses, and hub annotations (`SRMIST KTR`, `Global Sync`, etc.).

### Phase 3: Focus & LaserFlow Integration (`#focus`)
- [x] **LaserFlow WebGL Beam (`components/LaserFlow.tsx`)**:
  - High-energy directional laser beam targeting a floating glassmorphic UI card.
  - Mac-styled floating window previewing ZEVRA's 8 core divisions (Intelligence, Discovery, Learning, Development, Creativity, Research, Automation, Community).

### Phase 4: Shader Cards for Club Activities (`#activities`)
- [x] **ShaderCard Component (`components/ShaderCard.tsx`)**:
  - Replaced legacy text list with a responsive 4-card interactive grid.
  - WebGL 2.0 luminous flame shader rising organically from the card base (60fps turbulent FBM noise).
  - Customized strictly to ZEVRA's landing page theme (Solar Gold, Cyber Blue, Warm Amber, Electric Cyan) with **zero purple gradient**.
  - Glassmorphic action buttons ("Explore Workshops", "View Projects", etc.).

### Phase 5: Rising Lines Footer (`#footer`)
- [x] **RisingLines Component (`components/RisingLines.tsx`)**:
  - Fine filament light streaks rising upward from a glowing bottom horizon.
  - Soft transparent alpha blending (`0.15`–`0.35`), gentle height boundaries that protect text legibility, and warm champagne-gold + violet particle accents.
  - Top & side gradient masks preventing harsh boundary cuts.

### Phase 6: Production Engineering & Repository Hygiene
- [x] Comprehensive `.gitignore` protecting secrets, build outputs, and `.next` caches.
- [x] `.env.example` template for deployment configurations.
- [x] GitHub Actions automated CI workflow (`.github/workflows/ci.yml`).
- [x] `vercel.json` production headers (security headers + static asset caching).
- [x] Validated `metadataBase` in `app/layout.tsx` eliminating Next.js build warnings.

---

## 3. Remaining Work & Future Roadmap

The following tasks represent the technical roadmap for upcoming releases:

### Milestone 1: Dynamic Data & API Integration (Priority: High)
- [ ] **Join ZEVRA Form Backend**:
  - Connect `NEXT_PUBLIC_JOIN_ENDPOINT` to a production API endpoint (e.g. Next.js Route Handler `/api/join`, Supabase, or Google Sheets webhook).
  - Implement email confirmation trigger upon successful submission.
  - Add client-side rate limiting and Turnstile / reCAPTCHA anti-spam verification.
- [ ] **Dynamic Activities & Events Fetching**:
  - Transition static `lib/config.ts` arrays into headless CMS or JSON-driven collections for effortless updates without code rebuilds.

### Milestone 2: Member Portal & Ecosystem Apps (Priority: Medium)
- [ ] **Authentication & Profiles**:
  - NextAuth / Clerk integration for SRMIST student authentication (`@srmist.edu.in` domain verification).
  - "My ZEVRA" dashboard implementation (saved projects, event registrations, club badge wallet).
- [ ] **Club Showcase & Portfolio**:
  - Dedicated `/projects` gallery page with live demos, GitHub repo links, and student contributor tags.
  - Dedicated `/events` calendar page with RSVP tracking.

### Milestone 3: SEO, Performance & Analytics (Priority: Medium)
- [ ] **Sitemap & Robots.txt**:
  - Add `app/sitemap.ts` and `app/robots.ts` for automated search engine indexing.
- [ ] **Structured Data (Schema.org)**:
  - Add JSON-LD schema for `EducationalOrganization` and `Event` to enhance Google Search snippet ranking.
- [ ] **Web Analytics**:
  - Integrate privacy-friendly analytics (Vercel Analytics or Cloudflare Web Analytics).

### Milestone 4: Mobile & Accessibility Refinements (Priority: Low)
- [ ] Run full Lighthouse audit targeting 95+ scores across Performance, Accessibility, Best Practices, and SEO.
- [ ] Test WebGL battery efficiency and fallback states on ultra-low-power mobile devices.
