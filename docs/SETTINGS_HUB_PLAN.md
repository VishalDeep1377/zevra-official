# ZEVRA Account & Settings Hub — Implementation Plan (`SETTINGS_HUB_PLAN.md`)

> **Status:** Phase 0 Complete — Awaiting `"APPROVED"` before installing packages, running migrations, or editing code.
> **Verified Stack:** Next.js `15.1.12` · React `19.0.0` · Zod `^4.6.7` · Supabase SSR `@supabase/ssr@^0.12.7` · Upstash Redis `@upstash/redis@^1.41.1`

---

## 1. File Tree & Untouched Boundaries

### Files to Create
- `supabase/migrations/009_settings_oauth_privacy.sql` — Idempotent schema for `user_connected_apps`, `user_privacy_settings`, `user_login_activity`, column-level REVOKEs, RLS, and 90-day / 100-row retention cleanup.
- `features/settings/types.ts` — Shared TypeScript interfaces for security activity, connected OAuth apps, privacy settings, and export payload.
- `features/settings/settings.css` — Pure semantic CSS scoped under `.zd-set-*` (reusing `.zd-glass`, specular 1px top rims, brushed-gold CTAs, crimson danger glass, hidden dark scrollbars, 360px zero-overflow).
- `features/settings/oauth/crypto.ts` — AES-256-GCM encryption/decryption (`v1:iv:tag:ciphertext` base64) using `OAUTH_TOKEN_ENCRYPTION_KEY`.
- `features/settings/oauth/providers.ts` — OAuth 2.0 registry for `github`, `google_drive`, `notion`, and `canva` with least-privilege scopes, PKCE flags, auth methods, and `configured` checks.
- `features/settings/services/activity-logger.ts` — IPv4/IPv6 masking, UA browser/OS summary parser, and server-side `logUserLoginActivity()` writer via `createAdminClient()`.
- `features/settings/components/SettingsHub.tsx` — 3-tab shell (`?tab=profile|integrations|privacy`) with `role="tablist"` keyboard navigation and sliding glass indicator.
- `features/settings/components/ProfileSecurityTab.tsx` — Identity (inline name + avatar upload), read-only Access Tier (`ZVR-XXXX`, `FREE · MEMBER`), Email & Password update, Two-Factor Auth (TOTP enroll/QR/verify/unenroll), Sessions & Login Activity, and Danger Zone.
- `features/settings/components/TotpEnrollModal.tsx` — Focus-trapped modal rendering Supabase TOTP QR SVG, copyable secret, 6-digit verification, and graceful "MFA disabled in project" state.
- `features/settings/components/DeleteAccountModal.tsx` — Focus-trapped modal requiring exact `DELETE MY ACCOUNT` + re-auth before deletion.
- `features/settings/components/ConnectedAppsTab.tsx` — Vertical glass list for GitHub, Google Drive, Notion, Canva with status pills, human-readable scope chips, relative last-sync time, `Sync Now`, `Connect`, `Disconnect`, and OAuth toast handling.
- `features/settings/components/PrivacyDataTab.tsx` — `save_chat_history` & `allow_ai_memory` toggles, Clear Conversation History modal, Uploaded PDFs table with Delete, Public Link & Visibility switcher, Export My Data CTA, verified AI Provider Disclosure table, and Data Retention breakdown.
- `app/api/settings/security/email/route.ts` — `POST` email change request (`auth.updateUser({ email })`) + activity log.
- `app/api/settings/security/password/route.ts` — `POST` password update (min 8 chars, AAL2 check if MFA enrolled, graceful re-auth handling) + activity log.
- `app/api/settings/security/mfa/log/route.ts` — `POST` server-side log for `mfa_enrolled` / `mfa_removed` events.
- `app/api/settings/security/sessions/route.ts` — `POST` `sign_out_current` / `sign_out_all` (`scope: 'local' | 'global'`) + activity log.
- `app/api/settings/security/activity/route.ts` — `GET` current session summary + last 15 `user_login_activity` rows.
- `app/api/settings/account/delete/route.ts` — `POST` strict rate-limited account deletion (token revoke → Storage delete → `admin.deleteUser` → cookie clear).
- `app/api/settings/integrations/route.ts` — `GET` per-provider status with explicit non-token column allowlist.
- `app/api/settings/integrations/[provider]/connect/route.ts` — `GET` OAuth initiation with state + optional PKCE cookie.
- `app/api/settings/integrations/[provider]/callback/route.ts` — `GET` state/user verification, code exchange, token encryption, admin upsert.
- `app/api/settings/integrations/[provider]/sync/route.ts` — `POST` token refresh + lightweight API check + `last_synced_at` update.
- `app/api/settings/integrations/[provider]/route.ts` — `DELETE` best-effort provider revoke + DB row delete.
- `app/api/settings/privacy/route.ts` — `GET` / `PATCH` privacy toggles + uploaded files + total MB + profile visibility metadata.
- `app/api/settings/privacy/export/route.ts` — `GET` JSON export (`zevra-export-YYYY-MM-DD.json`, `3/hour` limit, zero tokens/vectors).
- `app/api/settings/privacy/clear-history/route.ts` — `POST` `{ confirm: true }` deleting user's threads & messages.
- `app/api/settings/privacy/files/[id]/route.ts` — `DELETE` ownership-checked document + Storage object deletion.

### Files to Modify
- `app/(dashboard)/dashboard/settings/page.tsx` — Thin server component loading initial profile/activity/integrations/privacy state and rendering `<SettingsHub />`.
- `app/privacy/page.tsx` — Upgrade existing public Privacy Policy with verified AI processors, OAuth AES-256-GCM token storage, verified retention TTLs, export/delete rights, and legal-review notice.
- `lib/ratelimit/index.ts` — Add dedicated sliding-window tiers: `settingsMutation` (`20 / 10m`), `settingsSensitive` (`5 / 15m`), `settingsExport` (`3 / 60m` or `3 / 30m`), and `settingsDelete` (`3 / 30m`).
- `.env.example` — Document optional `GITHUB_OAUTH_*`, `GOOGLE_DRIVE_OAUTH_*`, `NOTION_OAUTH_*`, `CANVA_OAUTH_*`, and `OAUTH_TOKEN_ENCRYPTION_KEY` (with `openssl rand -hex 32` generation note).
- **Pending User Decision (Sections 8 & 9 below):**
  - `app/api/intelligence/chat/route.ts` & `app/api/intelligence/memories/extract/route.ts` (privacy-toggle enforcement).
  - `app/auth/callback/route.ts` (login-activity `sign_in` write hook).

### Files to Create (Additional)
- `app/mfa/verify/page.tsx` *(Proposed in 2FA Sign-In Addendum below — NOT implemented until approved)*

### Explicitly Untouched (Unless Specifically Approved)
- Builder Profile (`/dashboard/profile`, `/u/[username]`, `features/profile/*`), Pillars `01`–`08` UI, `/login`, `/signup`, `DashboardShell.tsx`, `SidebarNav.tsx`, `TopBar.tsx` *(protected — exception requested in Phase 5 below)*, `/dashboard/page.tsx`, and migrations `001`–`008`.

---

## 2. Full SQL for Migration `supabase/migrations/009_settings_oauth_privacy.sql`

```sql
-- Migration 009: Account & Settings Hub (Connected OAuth Apps, Privacy Controls, Login Activity)

-- 1. Connected OAuth Apps (Tokens encrypted via AES-256-GCM server-side; zero client token access)
create table if not exists public.user_connected_apps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null check (provider in ('github', 'google_drive', 'notion', 'canva')),
  status text not null default 'connected' check (status in ('connected', 'expired', 'revoked')),
  provider_account_label text,
  scopes text[] not null default '{}',
  access_token_encrypted text,
  refresh_token_encrypted text,
  token_expires_at timestamptz,
  last_synced_at timestamptz,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

create index if not exists idx_user_connected_apps_user
  on public.user_connected_apps (user_id, provider);

alter table public.user_connected_apps enable row level security;

drop policy if exists "Users can view own connected apps" on public.user_connected_apps;
create policy "Users can view own connected apps"
  on public.user_connected_apps
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own connected apps" on public.user_connected_apps;
create policy "Users can delete own connected apps"
  on public.user_connected_apps
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Defense-in-depth: revoke column-level SELECT on encrypted token columns from client roles
revoke select (access_token_encrypted, refresh_token_encrypted)
  on public.user_connected_apps from anon, authenticated;

-- 2. User Privacy Settings
create table if not exists public.user_privacy_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  save_chat_history boolean not null default true,
  allow_ai_memory boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_privacy_settings enable row level security;

drop policy if exists "Users can view own privacy settings" on public.user_privacy_settings;
create policy "Users can view own privacy settings"
  on public.user_privacy_settings
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own privacy settings" on public.user_privacy_settings;
create policy "Users can insert own privacy settings"
  on public.user_privacy_settings
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own privacy settings" on public.user_privacy_settings;
create policy "Users can update own privacy settings"
  on public.user_privacy_settings
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. User Login & Security Activity
create table if not exists public.user_login_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_type text not null check (
    event_type in (
      'sign_in',
      'session_refresh',
      'password_changed',
      'email_change_requested',
      'mfa_enrolled',
      'mfa_removed',
      'sign_out_all'
    )
  ),
  auth_method text,
  user_agent_summary text,
  ip_masked text,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_login_activity_user_created
  on public.user_login_activity (user_id, created_at desc);

alter table public.user_login_activity enable row level security;

drop policy if exists "Users can view own login activity" on public.user_login_activity;
create policy "Users can view own login activity"
  on public.user_login_activity
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Retention trigger: keep latest 100 rows per user & prune rows older than 90 days
create or replace function public.prune_user_login_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.user_login_activity
  where user_id = new.user_id
    and (
      created_at < now() - interval '90 days'
      or id in (
        select id from public.user_login_activity
        where user_id = new.user_id
        order by created_at desc
        offset 100
      )
    );
  return new;
end;
$$;

drop trigger if exists trg_prune_user_login_activity on public.user_login_activity;
create trigger trg_prune_user_login_activity
  after insert on public.user_login_activity
  for each row execute function public.prune_user_login_activity();
```

---

## 3. API Route Table

All routes require `supabase.auth.getUser()`, validate input with **Zod v4** (`zod@^4.6.7`), enforce Upstash rate limiting (`lib/ratelimit/index.ts`), and return generic error messages.

| Method | Path | Auth | Rate Limit Tier | Zod Schema | Response Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/settings/security/email` | User | `settingsSensitive` (5/15m) | `{ email: z.string().email() }` | `{ ok: true, pendingEmail }` |
| `POST` | `/api/settings/security/password` | User + AAL2 if MFA | `settingsSensitive` (5/15m) | `{ newPassword: z.string().min(8).max(128) }` | `{ ok: true }` |
| `POST` | `/api/settings/security/mfa/log` | User | `settingsMutation` (20/10m) | `{ event: z.enum(['mfa_enrolled','mfa_removed']) }` | `{ ok: true }` |
| `POST` | `/api/settings/security/sessions` | User | `settingsSensitive` (5/15m) | `{ action: z.enum(['sign_out_current','sign_out_all']) }` | `{ ok: true, redirectTo: '/login' }` |
| `GET` | `/api/settings/security/activity` | User | `dashboardApi` (120/1m) | — | `{ currentSession, activity[] }` |
| `POST` | `/api/settings/account/delete` | User + AAL2 + Re-auth | `settingsDelete` (3/30m) | `{ confirmationText: z.literal('DELETE MY ACCOUNT'), password?: z.string() }` | `{ ok: true, redirectTo: '/' }` |
| `GET` | `/api/settings/integrations` | User | `dashboardApi` (120/1m) | — | `{ apps[] }` |
| `GET` | `/api/settings/integrations/[provider]/connect` | User | `settingsMutation` (20/10m) | `provider` enum | `302` redirect to provider consent |
| `GET` | `/api/settings/integrations/[provider]/callback` | User (cookie match) | `settingsMutation` (20/10m) | `code`, `state`, `error` | `302` redirect to `/dashboard/settings?tab=integrations` |
| `POST` | `/api/settings/integrations/[provider]/sync` | User | `settingsMutation` (20/10m) | `provider` enum | `{ status, lastSyncedAt, providerAccountLabel }` |
| `DELETE` | `/api/settings/integrations/[provider]` | User | `settingsMutation` (20/10m) | `provider` enum | `{ ok: true }` |
| `GET`/`PATCH` | `/api/settings/privacy` | User | `dashboardApi` / `settingsMutation` | `{ save_chat_history?: boolean, allow_ai_memory?: boolean }` | `{ settings, files[], totalBytes, share }` |
| `GET` | `/api/settings/privacy/export` | User | `settingsExport` (3/60m) | — | `200` JSON attachment `zevra-export-YYYY-MM-DD.json` |
| `POST` | `/api/settings/privacy/clear-history` | User | `settingsSensitive` (5/15m) | `{ confirm: z.literal(true) }` | `{ ok: true, deletedThreads, deletedMessages }` |
| `DELETE` | `/api/settings/privacy/files/[id]` | User | `settingsMutation` (20/10m) | `id` UUID | `{ ok: true }` |

---

## 4. Connected Apps OAuth 2.0 Config Table

Base URL: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/api/settings/integrations/{provider}/callback`.

| Provider | Auth URL | Token URL | Scopes & Human Labels | PKCE | Client Auth | Refresh & Quirks | Env Vars |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **GitHub** (`github`) | `https://github.com/login/oauth/authorize` | `https://github.com/login/oauth/access_token` | `read:user` ("Read profile handle") | Yes (S256) | Body (`client_id`, `client_secret`) | Send `Accept: application/json` on token exchange; fetch handle via `GET https://api.github.com/user` | `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET` |
| **Google Drive** (`google_drive`) | `https://accounts.google.com/o/oauth2/v2/auth` | `https://oauth2.googleapis.com/token` | `https://www.googleapis.com/auth/drive.file` ("Access ZEVRA-opened files only") | Yes (S256) | Body (`client_id`, `client_secret`) | `access_type=offline&prompt=consent`; refresh tokens expire after **7 days** while OAuth consent screen is in "Testing" status | `GOOGLE_DRIVE_OAUTH_CLIENT_ID`, `GOOGLE_DRIVE_OAUTH_CLIENT_SECRET` |
| **Notion** (`notion`) | `https://api.notion.com/v1/oauth/authorize` | `https://api.notion.com/v1/oauth/token` | Capabilities configured in Notion Integration ("Workspace pages & databases you select") | **No** | HTTP Basic (`client_id:client_secret`) | Add `owner=user` to authorize URL; verify via `/v1/users/me` | `NOTION_OAUTH_CLIENT_ID`, `NOTION_OAUTH_CLIENT_SECRET` |
| **Canva** (`canva`) | `https://www.canva.com/api/oauth/authorize` | `https://api.canva.com/rest/v1/oauth/token` | `design:meta:read profile:read` ("Read Canva profile & design metadata") | **Yes (S256)** | HTTP Basic (`client_id:client_secret`) | **Single-use refresh tokens:** persist new `refresh_token` atomically before using new `access_token`; mark `status='expired'` on failure | `CANVA_OAUTH_CLIENT_ID`, `CANVA_OAUTH_CLIENT_SECRET` |

> **Callback Binding:** The short-lived HttpOnly state cookie binds the initiating `user_id`; callback rejects if the active Supabase session user differs.

---

## 5. Token Encryption & Key-Rotation Note
- **Cipher:** Node `crypto` `aes-256-gcm` with a fresh random 12-byte IV per encryption.
- **Format:** `v1:<base64_iv>:<base64_auth_tag>:<base64_ciphertext>`.
- **Key Loading:** `OAUTH_TOKEN_ENCRYPTION_KEY` validated as exact 32 bytes (64 hex chars or 44-char base64); fails closed if missing or wrong length. Never logged or serialized to client responses.
- **Key Rotation:** Prefixing `v1:` allows future `v2:` rotation by introducing `OAUTH_TOKEN_ENCRYPTION_KEY_V2`, decrypting `v1:` rows with the old key and re-encrypting under `v2:` lazily on `sync` or via a one-off admin script.

---

## 6. MFA (Supabase Native TOTP) Flow
1. **Check Availability & Status:** Client calls `supabase.auth.mfa.listFactors()` + `supabase.auth.mfa.getAuthenticatorAssuranceLevel()`.
2. **Enroll:** Client calls `supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'ZEVRA Authenticator' })` → renders the returned SVG QR code + copyable `totp.secret`.
3. **Verify:** User enters 6-digit code → `supabase.auth.mfa.challengeAndVerify({ factorId, code })` → upgrades session to `aal2` → calls `POST /api/settings/security/mfa/log` (`mfa_enrolled`).
4. **Step-Up Enforcement:** Sensitive routes (`POST /api/settings/security/password`, `POST /api/settings/account/delete`) check `mfa.getAuthenticatorAssuranceLevel()` server-side: if `nextLevel === 'aal2'` and `currentLevel !== 'aal2'`, return `403` prompting the user to complete a TOTP challenge first.
5. **Unenroll:** Requires either current `aal2` or entering a valid 6-digit TOTP code (`challengeAndVerify` → `mfa.unenroll({ factorId })`) → calls `POST /api/settings/security/mfa/log` (`mfa_removed`).
6. **Disabled-Project Fallback:** If `enroll()` returns an error indicating MFA/TOTP is disabled on the Supabase project, the modal displays: *"Two-factor authentication is not enabled on this project yet. Enable TOTP in Supabase Auth → Multi-Factor Authentication."*

---

## 7. Account-Deletion Order of Operations (`POST /api/settings/account/delete`)
1. Verify `user`, strict rate limit (`settingsDelete`), `confirmationText === 'DELETE MY ACCOUNT'`, and AAL2 if MFA is enrolled (plus password check for email/password accounts or fresh `< 15m` session for OAuth-only accounts).
2. **Best-effort Provider Token Revocation:** Query `user_connected_apps` via `createAdminClient()`, decrypt tokens, and call provider revoke endpoints (`github`, `google_drive`, `canva`).
3. **Delete User Storage Objects:** List and remove all objects under `${user.id}/` in `avatars` and any `intelligence_documents` Storage paths if present.
4. **Delete Auth User (Cascades Postgres):** Call `createAdminClient().auth.admin.deleteUser(user.id)`. Because `public.profiles(id)` references `auth.users(id) on delete cascade`, and `user_connected_apps`, `user_privacy_settings`, `user_login_activity`, `intelligence_*`, `workspaces`, etc. reference `profiles(id) on delete cascade`, all user rows cascade cleanly.
5. **Clear Cookies & Redirect:** Sign out local SSR cookies and return `{ ok: true, redirectTo: '/' }`.

---

## 8. Privacy-Toggle Enforcement Plan (Awaiting Your Approval)
In `app/api/intelligence/chat/route.ts` and `app/api/intelligence/memories/extract/route.ts`:
- **`save_chat_history = false`:**
  - In `app/api/intelligence/chat/route.ts` (around line 415–515), fetch `user_privacy_settings` once per request (`select('save_chat_history, allow_ai_memory')`, defaulting both to `true` if no row exists or table is unmigrated).
  - When `save_chat_history === false`, skip creating/updating `intelligence_threads`, skip inserting `intelligence_messages`, `intelligence_artifacts`, and `intelligence_prompt_history`, and still stream the response normally using a transient `local-ephemeral-...` `threadId`.
- **`allow_ai_memory = false`:**
  - In `app/api/intelligence/chat/route.ts`: force `effectiveMemoryEnabled = input.memoryEnabled && privacy.allow_ai_memory` so it neither reads `intelligence_memories` (line 288) nor runs `maybeExtractAutoMemory()` (line 565).
  - In `app/api/intelligence/memories/extract/route.ts`: check `user_privacy_settings.allow_ai_memory`; if `false`, return `403` (`"AI Memory is disabled in Privacy & Data settings."`).

**Exact existing files outside `features/settings` that require this small additive edit:**
1. `app/api/intelligence/chat/route.ts`
2. `app/api/intelligence/memories/extract/route.ts`
*(Awaiting your explicit confirmation before touching these two files.)*

---

## 9. Login-Activity Write Path (Options + Recommendation)
- **Option A (Recommended):** Add a single non-fatal `logUserLoginActivity({ userId: data.user.id, eventType: 'sign_in', ... })` call inside `app/auth/callback/route.ts` right next to the existing `logAuthAuditEvent()` call (lines 19–23). This records every Google/GitHub OAuth and email-verification login with real masked IP + user-agent without touching `/login` or `/signup`.
- **Option B:** Record `session_refresh` lazily once per session inside `settings/page.tsx` if `user_login_activity` has 0 rows for the user.
*(Awaiting your confirmation to add the 1-line non-fatal hook in `app/auth/callback/route.ts`.)*

---

## 10. Risks, Assumptions, Env Vars & Manual Supabase Dashboard Steps

### Verified AI Processors, Infrastructure & Retention TTLs (for Privacy Tab & `/privacy`)
- **AI Processors (verified in code + `.env.local` keys):**
  - **Google Gemini API (`@google/genai`, `GEMINI_API_KEY` — free/standard API key tier):** Chat/reasoning (`GEMINI_FLASH_MODEL`, `GEMINI_FLASH_LITE_MODEL`), smart intent detection, PDF/auto memory extraction, claim verification, and 768-dim PDF embeddings (`GEMINI_EMBEDDING_MODEL`). Provider's own terms govern retention and possible training/use on free tier.
  - **GroqCloud (`api.groq.com`, `GROQ_API_KEY`):** Chat/reasoning (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`) and voice dictation (`whisper-large-v3-turbo`).
  - **OpenRouter (`openrouter.ai`, `OPENROUTER_API_KEY`, `openrouter/free`):** Free-tier selectable/fallback chat; upstream model providers' terms govern retention and possible use.
  - **Tavily Search (`api.tavily.com`, `TAVILY_API_KEY`):** Web search queries when Web Research is enabled.
- **Infrastructure Processors:**
  - **Supabase:** Authentication, Postgres database, and File Storage.
  - **Vercel:** Application hosting and serverless edge/node execution.
  - **Upstash:** Distributed Redis cache (`6h` Tavily cache) and sliding-window rate limiting.
- **Retention TTLs (verified in code):**
  - Tavily search cache in Upstash Redis: **6 hours** (`ex: 6 * 60 * 60` in `features/intelligence/services/web-search.ts`).
  - Chat threads, messages, PDF RAG chunks (still stored regardless of `save_chat_history` until deleted), and memories: stored until deleted by user (Clear History, File Delete, or Account Delete).
  - Login activity logs: **90 days or latest 100 entries** per user (enforced by migration `009` trigger).
- **Public Reachability:** `/privacy` is confirmed outside `/dashboard*` auth middleware (`middleware.ts`), publicly accessible without sign-in.

---

## 12. 2FA Sign-In Enforcement Addendum (Awaiting Separate Approval)
- **Current Sign-In Flow:** `/login` signs users in via Google/GitHub OAuth (`features/auth/GoogleOAuthButton.tsx`), landing on `app/auth/callback/route.ts` (`exchangeCodeForSession(code)`). Email/password login (`app/api/auth/login/route.ts`) returns `{ redirectTo }`.
- **Proposed Sign-In AAL2 Enforcement (NOT implemented until approved):**
  1. Create `app/mfa/verify/page.tsx` prompting for the 6-digit TOTP code (`mfa.challengeAndVerify()`), then redirecting to `next`.
  2. In `app/auth/callback/route.ts` (and `middleware.ts` on `/dashboard*`), check `supabase.auth.mfa.getAuthenticatorAssuranceLevel()`: if `nextLevel === 'aal2' && currentLevel !== 'aal2'`, redirect to `/mfa/verify?next=...`.
- **Until Approved:** The 2FA card in Settings strictly states: *"Protects sensitive actions: password change, account deletion, removing 2FA."* (never claiming sign-in protection).

---

## 13. Phase 5 — Account Menu Restyle (Protected File Exception)
- **Protected File:** `features/dashboard/TopBar.tsx` (lines 118–158) renders the current account dropdown (`Builder Profile · Profile & Settings · Knowledge Vault · Sign Out`).
- **Scope:** Held back until you explicitly reply **`"APPROVED PHASE 5"`** after Phases 1–4 are complete.

### New Optional Environment Variables (`.env.example` & Vercel)
- `OAUTH_TOKEN_ENCRYPTION_KEY` (32-byte hex or base64; generate via `openssl rand -hex 32`)
- `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`
- `GOOGLE_DRIVE_OAUTH_CLIENT_ID`, `GOOGLE_DRIVE_OAUTH_CLIENT_SECRET`
- `NOTION_OAUTH_CLIENT_ID`, `NOTION_OAUTH_CLIENT_SECRET`
- `CANVA_OAUTH_CLIENT_ID`, `CANVA_OAUTH_CLIENT_SECRET`

### Manual Steps You Must Perform
1. **Supabase Dashboard → Authentication → Multi-Factor Authentication:** Enable **TOTP** (App Authenticator) so 2FA enrollment works in production.
2. **Supabase Dashboard → Authentication → URL Configuration:** Ensure `https://zevra-official.vercel.app/**` and `http://localhost:3000/**` are in Redirect URLs (required for email-change verification links).
3. **OAuth Provider Consoles:** Register these exact callback URLs:
   - `https://zevra-official.vercel.app/api/settings/integrations/github/callback`
   - `https://zevra-official.vercel.app/api/settings/integrations/google_drive/callback`
   - `https://zevra-official.vercel.app/api/settings/integrations/notion/callback`
   - `https://zevra-official.vercel.app/api/settings/integrations/canva/callback`
   *(Plus `http://localhost:3000/api/settings/integrations/{provider}/callback` for local testing.)*

---

## 11. Test & Verification Checklist
- [ ] `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with 0 errors.
- [ ] Zero horizontal overflow at `360px`, `768px`, and `1280px` across all 3 tabs + `/privacy`.
- [ ] Profile & Security: inline name/avatar edit, email change notice, password change (with AAL2 check), TOTP enroll/QR/verify/unenroll (and disabled-project fallback), Sign Out This Device / All Devices, honest current session + login activity list.
- [ ] Connected Apps: graceful "OAuth Setup Required" when env vars unset; full connect/callback/sync/disconnect when configured.
- [ ] Privacy & Data: toggles persist and enforce behavior in Intelligence chat/memory; JSON export contains zero tokens/vectors; Clear History & File Delete work; `/privacy` renders publicly.
- [ ] Security: `user_connected_apps` token columns unreadable via anon/authenticated client; `role`/`plan_tier`/`member_number` remain immutable; RLS isolates two test users; `git diff --stat` confirms protected files untouched.
