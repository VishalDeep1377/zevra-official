# ZEVRA Production Auth, 10,000-User Scale Infrastructure & 8-Pillar Dashboard — Implementation Plan

> **Status:** Awaiting Explicit User Approval (No code or packages have been modified yet).

---

## 1. Line-by-Line Repository Audit Findings

### 1.1 Runtime, Framework & Dependencies (`package.json`, `next.config.mjs`, `tsconfig.json`)
- **Framework:** `next@^15.1.12` (App Router, `reactStrictMode: true` in `next.config.mjs`).
- **UI Runtime:** `react@19.0.0`, `react-dom@19.0.0`, `typescript@5.7.3` (`strict: true`, `@/*` path alias in `tsconfig.json`).
- **Existing Dependencies:** `@fontsource-variable/manrope@^5.3.0`, `@supabase/supabase-js@^2.119.2`, `@use-gesture/react@^10.3.1`, `gsap@^3.15.1`.
- **Styling Stack:** Although `tailwindcss@^4.3.5`, `postcss@^8.5.33`, and `autoprefixer@^10.7.0` appear in `devDependencies`, there is **no** `postcss.config.*`, **no** `tailwind.config.*`, and **no** `@import "tailwindcss"` in `app/globals.css`. The entire application uses **pure semantic CSS** with CSS custom properties.
- **New Packages Required (Phase 1–3):**
  - `@supabase/ssr` (PKCE cookie-based App Router auth)
  - `@upstash/ratelimit` and `@upstash/redis` (distributed sliding-window rate limiting)
  - `zod` (shared client/server validation schemas)

### 1.2 CSS Tokens & Potential Conflicts (`app/globals.css`, `app/layout.tsx`)
- **Existing `:root` Design Tokens (`app/globals.css` lines 1–13):**
  - `--black: #030303`, `--navy: #070d1c`, `--gold: #d7ad62`, `--gold-light: #f3d69b`, `--gold-dark: #9f7632`, `--blue: #4f8cff`, `--text: #f5f5f7`, `--muted: #b8bec9`, `--line: rgba(215, 173, 98, 0.22)`, `--line-soft: rgba(255, 255, 255, 0.1)`, `--nav-h: 68px`.
  - Footer uses scoped `--zf-*` tokens (`--zf-bg: #050505`, `--zf-gold-2: #f2b84b`, etc.).
- **Potential CSS Conflicts Identified:**
  - `app/globals.css` applies bare tag rules (`h2 { font-size: clamp(2rem, 4.6vw, 3.6rem); ... }`, `h3`, `body`, `a`, `img`, `:focus-visible`).
  - **Mitigation:** All new Auth (`(auth)`) and Dashboard (`(dashboard)`) styles will use isolated, prefixed class namespaces (`.za-*` for Auth, `.zd-*` for Dashboard) inside dedicated CSS files (`app/(auth)/auth.css` and `app/(dashboard)/dashboard.css`), with explicit `.zd h2` / `.za h2` resets so marketing landing styles never leak into the app shell and vice versa.

### 1.3 Existing Components & Navigation (`components/*.tsx`)
- `app/page.tsx` renders `<Nav />`, `<Hero />`, `<Sections />`, `<Footer />`.
- `components/Nav.tsx` uses hash anchor links (`#about`, `#focus`, `#activities`, `#identity`, `#vision`, `#join`), a desktop 3D mega-panel, and a mobile drawer.
  - **Integration Strategy:** Keep `app/page.tsx` at `/` unchanged. Enhance `components/Nav.tsx` to accept/read auth state cleanly and render **Sign In** + **Get Started** when logged out, or **Dashboard** + user avatar chip when logged in, without altering the existing 3D mega-panel or scroll progress bar.

### 1.4 Existing Backend, Env & Schema (`app/api/join/route.ts`, `.env.example`, `supabase/schema.sql`, `vercel.json`)
- **Supabase Table (`supabase/schema.sql`):** `public.member_applications` (`id`, `name`, `email`, `register_number`, `programme`, `interest`, `status`, `created_at`) with RLS enabled and 2 B-tree indexes. **Must be preserved intact.**
- **Join API (`app/api/join/route.ts`):** Validates 5 fields (`name`, `email`, `registerNumber`, `programme`, `interest`) and inserts via `@supabase/supabase-js` using `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Currently lacks rate limiting.
- **Env Variable Alignment (`.env.example` & `.env.local`):**
  - Existing `.env.local` defines `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_JOIN_ENDPOINT=/api/join`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
  - Browser Supabase SSR clients require `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
  - **Resolution:** Support `process.env.NEXT_PUBLIC_SUPABASE_URL` (with server fallback to `process.env.SUPABASE_URL`) and `process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` so existing `.env.local` + `/api/join` continue working while remaining standard `@supabase/ssr` compliant.
- **Vercel Headers (`vercel.json`):** Already configures `X-Content-Type-Options`, `X-Frame-Options: DENY`, `X-XSS-Protection`, `Referrer-Policy`, and immutable caching for `/videos/*` and `/images/*`. Root `middleware.ts` will add `Permissions-Policy` and production `Strict-Transport-Security` cleanly without breaking WebGL/Canvas or OAuth redirects.

---

## 2. Complete File-by-File Creation & Modification Map

### 2.1 Configuration & Environment
| Action | File | Purpose |
|---|---|---|
| Modify | `package.json` | Add `@supabase/ssr`, `@upstash/ratelimit`, `@upstash/redis`, `zod` |
| Modify | `.env.example` | Document `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` |
| Create | `middleware.ts` | Session refresh (`getUser()`), `/dashboard/:path*` protection, `/login` & `/signup` auth redirect, security headers |

### 2.2 Core Infrastructure (`lib/`)
| Action | File | Purpose |
|---|---|---|
| Create | `lib/supabase/client.ts` | Browser `createBrowserClient` helper |
| Create | `lib/supabase/server.ts` | Server Component / Route Handler `createServerClient` using Next 15 `await cookies()` |
| Create | `lib/supabase/middleware.ts` | `updateSession(request)` helper calling `supabase.auth.getUser()` |
| Create | `lib/supabase/admin.ts` | Server-only `createAdminClient()` guarded against client bundle imports |
| Create | `lib/ratelimit/index.ts` | Upstash sliding-window rate limiters (`authLogin`, `authSignup`, `authReset`, `apiJoin`, `dashboardApi`) + dev-only memory fallback |
| Create | `lib/security/redirect-guard.ts` | Strict `sanitizeRedirectPath()` allowing only relative `/` paths (blocking `//`, `http:`, `\`) |
| Create | `lib/security/turnstile.ts` | Cloudflare Turnstile server verification (graceful dev bypass when keys unset) |
| Create | `lib/security/headers.ts` | Shared security header helper (`Permissions-Policy`, HSTS in prod, etc.) |
| Create | `lib/validations/auth.ts` | Shared `zod` schemas for login, signup (10+ char strong password), forgot/reset password, profile update |
| Create | `lib/pillars/registry.ts` | Single source of truth for all 8 pillars (`01`–`08`: slug, title, subtitle, route, icon, accent, description) |

### 2.3 Database Migrations (`supabase/migrations/`)
| Action | File | Purpose |
|---|---|---|
| Preserve | `supabase/schema.sql` | Keep `member_applications` untouched |
| Create | `supabase/migrations/001_profiles_and_workspaces.sql` | `profiles` table, `workspaces` table, `handle_new_user()` trigger for Email + Google OAuth, RLS policies, B-tree indexes |
| Create | `supabase/migrations/002_pillar_activity_and_audit_logs.sql` | `pillar_activity_logs` & `auth_audit_logs` tables, RLS policies, composite `(user_id, created_at DESC)` indexes |

### 2.4 API & Auth Routes (`app/`)
| Action | File | Purpose |
|---|---|---|
| Modify | `app/api/join/route.ts` | Retrofit `apiJoin` distributed rate limiting (`5 req / 10 min / IP`) + `429` headers, preserving existing response contract |
| Create | `app/api/health/route.ts` | Non-sensitive service readiness & timestamp endpoint (`GET /api/health`) |
| Create | `app/auth/callback/route.ts` | PKCE `exchangeCodeForSession(code)` + strict `sanitizeRedirectPath` + audit log |
| Create | `app/auth/signout/route.ts` | `POST`-only sign-out clearing auth cookies |
| Create | `app/auth/auth-code-error/page.tsx` | Graceful recovery UI for expired/invalid OAuth or verification links |
| Create | `app/(auth)/layout.tsx` & `app/(auth)/auth.css` | Split-screen dark obsidian/gold/blue Auth layout |
| Create | `app/(auth)/login/page.tsx` | Email/password + Google OAuth + Turnstile + honeypot + `?next=` support |
| Create | `app/(auth)/signup/page.tsx` | Signup form + real-time password strength meter + Google OAuth + email verification screen with resend cooldown |
| Create | `app/(auth)/forgot-password/page.tsx` | Password recovery request with rate limiting |
| Create | `app/(auth)/reset-password/page.tsx` | Password update form after recovery callback |

### 2.5 Marketing Nav Integration (`components/`)
| Action | File | Purpose |
|---|---|---|
| Modify | `components/Nav.tsx` | Add auth-aware actions (**Sign In / Get Started** when logged out, **Dashboard + Avatar Chip** when logged in) |
| Modify | `app/globals.css` | Add minimal `.nav__auth` styles matching existing `.nav__cta` pill aesthetic |

### 2.6 Protected Dashboard & 8-Pillar Modular Architecture (`app/(dashboard)/` & `features/`)
| Action | File | Purpose |
|---|---|---|
| Create | `features/auth/*` | `AuthCard`, `LoginForm`, `SignupForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `GoogleOAuthButton`, `PasswordStrengthMeter`, `actions.ts` |
| Create | `features/dashboard/*` | `DashboardShell.tsx`, `SidebarNav.tsx`, `TopBar.tsx`, `CommandPalette.tsx` (`Cmd/Ctrl + K`), `WorkspaceSelector.tsx`, `PillarOverviewGrid.tsx` |
| Create | `app/(dashboard)/dashboard/layout.tsx` & `dashboard.css` | Server-verified (`getUser()`) protected shell fetching `profile` + active `workspace` |
| Create | `app/(dashboard)/dashboard/page.tsx`, `loading.tsx`, `error.tsx` | **MY ZEVRA** Personal Hub (overview of all 8 pillars, quick launch, recent cross-pillar activity) |
| Create | `app/(dashboard)/dashboard/settings/page.tsx` | Profile, role/plan badge, security & active session controls |
| Create | `app/(dashboard)/dashboard/vault/page.tsx` | Personal Knowledge Vault shell |
| Create | `app/(dashboard)/dashboard/{intelligence,discovery,learning,development,creativity,research,automation,community}/{page,loading,error}.tsx` | Dedicated routes for Pillars `01`–`08` |
| Create | `features/{intelligence,discovery,learning,development,creativity,research,automation,community}/` | Isolated modular directories (`components/`, `hooks/`, `services/`, `types.ts`, `config.ts`, `index.ts`) for each of the 8 pillars |

---

## 3. SQL Migration Plan (Preserving `supabase/schema.sql`)

1. **Existing Table Preserved:** `public.member_applications` remains untouched in `supabase/schema.sql`.
2. **Migration `001_profiles_and_workspaces.sql`:**
   - `public.profiles`:
     - `id uuid primary key references auth.users(id) on delete cascade`
     - `email text not null unique`
     - `full_name text`, `username text unique`, `avatar_url text`
     - `role text not null default 'member' check (role in ('member', 'mentor', 'admin'))`
     - `plan_tier text not null default 'free' check (plan_tier in ('free', 'pro', 'enterprise'))`
     - `onboarding_completed boolean not null default false`
     - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
   - `public.workspaces`:
     - `id uuid primary key default gen_random_uuid()`
     - `owner_id uuid not null references public.profiles(id) on delete cascade`
     - `name text not null`, `slug text not null`, `is_default boolean not null default false`
     - `created_at timestamptz not null default now()`, unique `(owner_id, slug)`
   - **Trigger `public.handle_new_user()`** (`SECURITY DEFINER`, `set search_path = public`):
     - On `AFTER INSERT ON auth.users`, extracts `full_name` / `name` and `avatar_url` / `picture` from `new.raw_user_meta_data`, generates a collision-safe username slug, inserts into `public.profiles`, and creates the user's default `"My ZEVRA"` workspace (`is_default = true`).
   - **RLS:** `auth.uid() = id` on `profiles` (`SELECT`, `UPDATE`); `auth.uid() = owner_id` on `workspaces` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
   - **Indexes:** B-tree indexes on `profiles(email)`, `profiles(username)`, `workspaces(owner_id)`.
3. **Migration `002_pillar_activity_and_audit_logs.sql`:**
   - `public.pillar_activity_logs` (`id`, `user_id` FK, `workspace_id` FK, `pillar_key`, `action`, `metadata jsonb`, `created_at`) with composite index `(user_id, created_at desc)` and `(workspace_id, pillar_key, created_at desc)`.
   - `public.auth_audit_logs` (`id`, `user_id` FK nullable, `event_type`, `ip_hash`, `user_agent`, `created_at`) with index `(user_id, created_at desc)` — readable only by `service_role` / admins.

---

## 4. Rate Limiting, Security Headers & Session Lifecycle

### 4.1 Distributed Rate-Limiting Tiers (`lib/ratelimit/index.ts`)
Using `@upstash/ratelimit` (`Ratelimit.slidingWindow`) + `@upstash/redis` (with automatic dev-only in-memory fallback when `NODE_ENV === 'development'` and Upstash env vars are unset):
- `authLogin`: **5 req / 15 min** per `(IP + normalized email)` AND **20 req / 15 min** per `IP`
- `authSignup`: **3 req / 30 min** per `IP`
- `authReset`: **3 req / 30 min** per `(IP + email)`
- `apiJoin`: **5 req / 10 min** per `IP`
- `dashboardApi`: **120 req / 1 min** per authenticated `user_id`
- All `429` responses include: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After`.

### 4.2 Session Lifecycle & Security Flow
1. **Middleware (`middleware.ts`):** Runs on page & API routes (excluding `_next/static`, `_next/image`, static media). Calls `supabase.auth.getUser()` to refresh cookies and verify JWT integrity with Supabase Auth.
2. **Route Protection:**
   - Unauthenticated request to `/dashboard/*` → `307` redirect to `/login?next=<encodedPath>`.
   - Authenticated request to `/login` or `/signup` → `307` redirect to `/dashboard`.
3. **PKCE OAuth / Email Verification (`/auth/callback`):** Exchanges `code` for session, sanitizes `next` via `sanitizeRedirectPath()`, logs auth audit event, and redirects safely.
4. **Sign Out (`/auth/signout`):** `POST`-only route handler calling `supabase.auth.signOut()` and clearing SSR cookies.

---

## 5. Verification Checklist
- [ ] `npm run lint` (`tsc --noEmit`) passes with **0 errors**.
- [ ] `npm run build` (`next build`) succeeds cleanly with all routes (`(auth)`, `(dashboard)` 8 pillars, `/api/join`, `/api/health`, `/auth/*`) compiled.
- [ ] Existing `/` landing page (`Nav`, `Hero` video, `LaserFlow`, `ShaderCard`, `DomeGallery`, `HoloMosaic`, `Footer`, `JoinModal` → `/api/join`) remains visually intact and functional.
- [ ] Unauthenticated access to `/dashboard` and `/dashboard/intelligence` redirects to `/login?next=...`.
- [ ] Open-redirect attempts (`?next=//evil.com`, `?next=https://evil.com`) are rejected and fall back to `/dashboard`.
- [ ] Rate-limiter returns `429` with `X-RateLimit-*` and `Retry-After` headers when thresholds are exceeded.
- [ ] `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT_GUIDE.md`, and `docs/PROGRESS_AND_ROADMAP.md` updated to reflect the new architecture and Supabase setup steps.
