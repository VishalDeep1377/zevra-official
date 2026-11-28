# ZEVRA — Engineering Changelog & Remaining Roadmap (2026-11-28)

This document summarizes everything built and verified on **November 28, 2026**, along with the remaining setup steps and upcoming product roadmap.

---

## 1. Completed Today

### A. ZEVRA Builder Profile (`/dashboard/profile`) & Public View (`/u/[username]`)
Built the focused **2-Card Liquid Glass Builder Profile** system, database migration, secure APIs, and public shareable route:

- **Database & Security (`supabase/migrations/008_member_profile_core.sql`):**
  - Extended `public.profiles` with `member_number`, `department`, `graduation_year`, `availability_status`, `social_links`, and `profile_visibility`.
  - Updated `protect_profile_privileged_fields()` so `member_number` cannot be modified by non-`service_role` users.
  - Kept `public.profiles` RLS strictly `auth.uid() = id` (no `anon` `SELECT` policy) to guarantee zero `email` or `plan_tier` exposure.
- **Backend Services & APIs:**
  - `features/profile/services/streak-engine.ts`: Timezone-safe 53-week GitHub contribution calendar math (`buildStreakStatsFromEvents`, `aggregateUserStreak`, `ensureDailyProfileCheckIn`) and 8-pillar activity breakdown.
  - `features/profile/services/profile-repository.ts`: Server-side `getBuilderProfile()` and `getPublicBuilderProfile()` using `createAdminClient()` with an explicit safe column allowlist and `profile_visibility` enforcement (`public`, `club_only`, `private`).
  - `app/api/profile/route.ts` (`GET` / `PATCH`): Zod v4 validation, `https://`-only `social_links` sanitization, and reserved username rejection (`admin`, `api`, `auth`, `dashboard`, `login`, `signup`, `profile`, `settings`, `zevra`, `support`, `club`).
  - `app/api/profile/avatar/route.ts` (`POST`): Validates `png`/`jpeg`/`webp` uploads up to 2 MB, uploads to Supabase Storage `avatars`, and caps any missing-bucket base64 fallback at 150 KB.
- **2-Card Liquid Glass UI (`features/profile/`):**
  - **Card 1 — 3D Holographic Member ID Card (`MemberIdCard3D.tsx`):**
    - Upgraded to a deep **Obsidian & Brushed Champagne-Gold** finish with pointer-tracking `±8deg` 3D tilt, diagonal metallic foil sheen, `3px` gold avatar halo, `CORE MEMBER` & `ZVR-XXXX` pills, pulsing emerald availability dot, and frosted social orbs.
    - 180° flip-to-QR back face using `qrcode`, plus 2× Retina PNG export (`Share Card`) with CORS-safe `crossOrigin = 'anonymous'` fallback to a brushed-gold initials monogram orb.
  - **Card 2 — GitHub-Style 8-Pillar Proof of Work (`ProofOfWorkCard.tsx`):**
    - 53-week × 7-day floating glass heatmap auto-scrolled to the latest week, sticky `Mon`/`Wed`/`Fri` weekday labels on mobile, `Streak` / `Best` / `Actions` telemetry pills, hover tooltip, and 8-pillar mastery bars.
  - **Slide-Over Editor (`EditProfileDrawer.tsx`):** Portal-mounted drawer for updating avatar, name, username, department, graduation year, availability, visibility, and social links.
  - **Deployment URL & Mobile Alignment:** Configured public profile links, QR codes, and PNG exports to use `https://zevra-official.vercel.app/u/{username}`, fixed SSR/client hydration mismatch, and aligned all mobile header/card layouts.

### B. Dashboard Top Navigation Bar & Global Web Search
- **Liquid Glass TopBar (`features/dashboard/TopBar.tsx`, `app/(dashboard)/dashboard.css`):**
  - Upgraded `.zd-topbar` into a floating Liquid Glass capsule with a `1px` specular catchlight, champagne-gold `MY ZEVRA` breadcrumb, live emerald workspace status dot, gold-rimmed avatar pill, and active-route highlighting in the user dropdown.
- **Web Search Integration (`TopBar.tsx`, `features/dashboard/CommandPalette.tsx`):**
  - Removed the `⌘K` keycap badge from the top search bar.
  - Added **Search Web (Google)** (triggered directly on `Enter` or click) and **AI Web Research (Perplexity)** actions alongside pillar quick-jumping (including `Builder Profile`).

### C. Earlier Mobile & Intelligence UX Polish
- Added persistent chat history (`New Chat`, `Chat History`, thread deletion) in Intelligence.
- Aligned mobile layouts across Command Center, Discovery, and the TopBar profile dropdown.

---

## 2. Remaining Purpose & Next Steps

### Immediate Setup (Required Before Production Use)
1. **Run Migration `008` in Supabase:** Apply `supabase/migrations/008_member_profile_core.sql` to the production Supabase database so `member_number`, `department`, `graduation_year`, `availability_status`, `social_links`, and `profile_visibility` columns exist.
2. **Create `avatars` Storage Bucket:** Ensure a public `avatars` bucket is provisioned in Supabase Storage for profile photo uploads larger than 150 KB.
3. **Deploy to Vercel:** Push the verified changes so `https://zevra-official.vercel.app/dashboard/profile` and `https://zevra-official.vercel.app/u/[username]` are live.

### Deferred Builder Profile Expansions
4. **Verified Skills & Badges Card:** Add skill verification tags and earned ZEVRA/hackathon badges to the Builder Profile.
5. **Shipped Projects & Hackathons Card:** Add a project portfolio & hackathon submission showcase below the 2 flagship cards.

### Core Platform & Pillar Roadmap
6. **Build Out Pillars `03`–`08`:** Implement full interactive workflows for `03 Learning`, `04 Development`, `05 Creativity`, `06 Research`, `07 Automation`, and `08 Community`.
7. **Interactive Workspace Switcher & Live Notifications:** Connect the topbar workspace pill to multi-workspace switching and wire the notification bell to a live activity/updates popover.
