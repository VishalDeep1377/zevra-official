# ZEVRA Setup Guide — Auth, 10,000-User Scale & 8-Pillar Dashboard

This guide walks through configuring **Supabase Auth + Migrations**, **Google Cloud Console OAuth**, **Upstash Redis Rate Limiting**, and **Cloudflare Turnstile** for local development and production deployment on Vercel.

---

## 1. Supabase Database Migrations & Pooling (10,000+ Users)

1. Open your Supabase Dashboard → **SQL Editor**.
2. Ensure the base table in [`supabase/schema.sql`](../supabase/schema.sql) (`public.member_applications`) has already been run.
3. Run [`supabase/migrations/001_profiles_and_workspaces.sql`](../supabase/migrations/001_profiles_and_workspaces.sql):
   - Creates `public.profiles` and `public.workspaces`.
   - Adds `set_updated_at()` and `protect_profile_privileged_fields()` triggers so authenticated users cannot escalate `role`, `plan_tier`, or `email`.
   - Adds `handle_new_user()` trigger to auto-provision a profile + default **"My ZEVRA"** workspace on Email and Google OAuth signups.
   - Enables RLS and B-tree indexes.
4. Run [`supabase/migrations/002_pillar_activity_and_audit_logs.sql`](../supabase/migrations/002_pillar_activity_and_audit_logs.sql):
   - Creates `public.pillar_activity_logs` and `public.auth_audit_logs` with composite `(user_id, created_at DESC)` indexes.
5. Run [`supabase/migrations/003_discovery_hub.sql`](../supabase/migrations/003_discovery_hub.sql):
   - Creates `discovery_items`, `discovery_workflows`, `discovery_bookmarks`, and `discovery_agent_runs`.
6. Run [`supabase/migrations/004_knowledge_vault.sql`](../supabase/migrations/004_knowledge_vault.sql):
   - Creates `knowledge_vault_items` with RLS policies.
7. Run [`supabase/migrations/005_intelligence_hub.sql`](../supabase/migrations/005_intelligence_hub.sql):
   - Creates `intelligence_threads`, `intelligence_messages`, `intelligence_documents`, `intelligence_document_chunks` (768-dim `pgvector` + `match_intelligence_chunks` RPC), `intelligence_artifacts`, `intelligence_task_plans`, `intelligence_memories`, and `intelligence_prompt_history`.
8. Run [`supabase/migrations/006_user_token_quota.sql`](../supabase/migrations/006_user_token_quota.sql):
   - Creates `user_token_quotas` (16,000 tokens / 24h) and the `get_user_token_quota()` RPC. *(Note: migrations in `supabase/migrations/` jump from `006` to `008`; there is no `007`.)*
9. Run [`supabase/migrations/008_member_profile_core.sql`](../supabase/migrations/008_member_profile_core.sql):
   - Extends `public.profiles` (`member_number`, `department`, `graduation_year`, `availability_status`, `social_links`, `profile_visibility`) and locks `member_number` in `protect_profile_privileged_fields()`.
10. Run [`supabase/migrations/009_settings_oauth_privacy.sql`](../supabase/migrations/009_settings_oauth_privacy.sql) *(must be applied before `/dashboard/settings` is used)*:
   - Creates `user_connected_apps` (revokes table-level `SELECT` and grants only non-token columns to `authenticated`), `user_privacy_settings`, `user_login_activity` (90-day / 100-row pruning trigger), and `updated_at` triggers.
   - Verify in Supabase SQL Editor that `authenticated` cannot read encrypted token columns:
     ```sql
     SELECT has_column_privilege('authenticated', 'public.user_connected_apps', 'access_token_encrypted', 'SELECT');
     -- Expected: false
     ```
11. **Supavisor Connection Pooling (10,000+ User Scale):**
   - In Supabase **Project Settings → Database**, use the **Transaction Pooler (Supavisor)** port (`6543`) if connecting any direct Postgres/ORM clients from serverless functions.
   - The `@supabase/ssr` and `@supabase/supabase-js` HTTP/PostgREST clients already pool connections through Supabase's API gateway automatically.

---

## 2. Supabase Auth URL, MFA & Google OAuth Setup

### A. Supabase Auth Redirect URLs
In Supabase Dashboard → **Authentication → URL Configuration**:
- **Site URL:** `https://your-production-domain.com` (or `http://localhost:3000` during local dev)
- **Redirect URLs (add all that apply):**
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/**`
  - `https://your-production-domain.com/auth/callback`
  - `https://your-production-domain.com/**`
  - `https://*.vercel.app/auth/callback` (if using Vercel preview deployments)

*(Note: `app/api/settings/security/email/route.ts` calls `supabase.auth.updateUser({ email: nextEmail })` without `emailRedirectTo`, so email-change confirmation links redirect to your configured **Site URL** / wildcard **Redirect URLs**.)*

### B. Multi-Factor Authentication (TOTP)
In Supabase Dashboard → **Authentication → Multi-Factor Authentication**:
- Enable **TOTP** (Authenticator App) so users can enroll and manage 2FA from `/dashboard/settings`.

### C. Google Cloud Console OAuth
1. Go to [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials**.
2. Create (or select) an **OAuth 2.0 Client ID** (Application type: **Web application**).
3. Under **Authorized JavaScript origins**, add:
   - `http://localhost:3000`
   - `https://your-production-domain.com`
4. Under **Authorized redirect URIs**, add your Supabase callback URL:
   - `https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/auth/v1/callback`
5. Copy the **Client ID** and **Client Secret**, then paste them into:
   - **Supabase Dashboard → Authentication → Providers → Google** → Enable and Save.

---

## 3. Upstash Redis (Distributed Sliding-Window Rate Limiting)

1. Create a free/serverless Redis database at [console.upstash.com](https://console.upstash.com/).
2. Copy **REST URL** and **REST Token** into `.env.local` and **Vercel Environment Variables**:
   ```env
   UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
   UPSTASH_REDIS_REST_TOKEN=your-upstash-token
   ```
3. **Active Rate-Limit Tiers (`lib/ratelimit/index.ts`):**
   - `authLoginIdentifier`: `5 req / 15 min` per `(IP + email)`
   - `authLoginIp`: `20 req / 15 min` per `IP`
   - `authSignup`: `3 req / 30 min` per `IP`
   - `authReset`: `3 req / 30 min` per `(IP + email)`
   - `apiJoin`: `5 req / 10 min` per `IP`
   - `dashboardApi`: `120 req / 1 min` per `user_id`
   - `settingsMutation`: `20 req / 10 min` per `user_id` (`prefix: 'rl:settings:mutation'`)
   - `settingsSensitive`: `5 req / 15 min` per `user_id` (`prefix: 'rl:settings:sensitive'`)
   - `settingsExport`: `3 req / 60 min` per `user_id` (`prefix: 'rl:settings:export'`)
   - `settingsDelete`: `3 req / 30 min` per `user_id` (`prefix: 'rl:settings:delete'`)

*(In local development with `NODE_ENV=development`, an in-memory sliding-window fallback activates automatically if Upstash env vars are unset.)*

---

## 4. Cloudflare Turnstile (Anti-Bot Defense)

1. In [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Turnstile**, add a widget for your domain (and `localhost` for testing).
2. Add the keys to `.env.local` and Vercel:
   ```env
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAAA...
   TURNSTILE_SECRET_KEY=0x4AAAAAAA...
   ```
3. If unset in local development, Turnstile verification gracefully bypasses so you can test auth flows immediately.

---

## 5. Connected Apps OAuth 2.0 Setup

Any provider whose env vars are omitted shows **"OAuth Setup Required"** in `/dashboard/settings?tab=integrations`. All callback URLs use `{NEXT_PUBLIC_SITE_URL}/api/settings/integrations/{provider}/callback`.

| Provider | Where to Register | Callback URL | Scopes (`features/settings/oauth/providers.ts`) | Notes / Quirks |
|---|---|---|---|---|
| **GitHub** (`github`) | GitHub → **Settings → Developer settings → OAuth Apps** | `{NEXT_PUBLIC_SITE_URL}/api/settings/integrations/github/callback` | `read:user` | Uses PKCE (`S256`), body client auth, supports token revocation. |
| **Google Drive** (`google_drive`) | Google Cloud Console → **APIs & Services → Credentials → OAuth client ID** | `{NEXT_PUBLIC_SITE_URL}/api/settings/integrations/google_drive/callback` | `https://www.googleapis.com/auth/drive.file` | Create a **separate** OAuth client for Drive (do not reuse the Supabase sign-in client). Uses PKCE (`S256`), `access_type=offline`, `prompt=consent`. Google refresh tokens expire after 7 days while the OAuth consent screen is in **Testing** status. |
| **Notion** (`notion`) | Notion → **My Integrations → Public integration** | `{NEXT_PUBLIC_SITE_URL}/api/settings/integrations/notion/callback` | Configured in Notion integration UI (`owner=user`) | No PKCE, uses HTTP Basic auth, and Notion has no OAuth revoke API (`supportsRevoke: false`; disconnecting deletes the local row only). |
| **Canva** (`canva`) | Canva Developer Portal → **Integrations** | `{NEXT_PUBLIC_SITE_URL}/api/settings/integrations/canva/callback` | `design:meta:read`, `profile:read` | Uses PKCE (`S256`), HTTP Basic auth, supports revocation. **Canva refresh tokens are single-use** (each refresh issues a new refresh token). |

## 6. Required Environment Variables Summary

`NEXT_PUBLIC_SITE_URL` must match the exact origin (`scheme://host[:port]`) registered in your OAuth provider callback URLs.

| Variable | Scope | Required |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Client & Server | Yes (`http://localhost:3000` / prod URL) |
| `NEXT_PUBLIC_SUPABASE_URL` | Client & Server | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | Client & Server | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Only | Yes |
| `OAUTH_TOKEN_ENCRYPTION_KEY` | Server Only | Yes for Connected Apps (`openssl rand -hex 32`; if lost, stored connections become unreadable and users must reconnect) |
| `UPSTASH_REDIS_REST_URL` | Server Only | Production |
| `UPSTASH_REDIS_REST_TOKEN` | Server Only | Production |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Client | Optional (Anti-bot) |
| `TURNSTILE_SECRET_KEY` | Server Only | Optional (Anti-bot) |
| `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET` | Server Only | Optional (Connected Apps) |
| `GOOGLE_DRIVE_OAUTH_CLIENT_ID` / `GOOGLE_DRIVE_OAUTH_CLIENT_SECRET` | Server Only | Optional (Connected Apps) |
| `NOTION_OAUTH_CLIENT_ID` / `NOTION_OAUTH_CLIENT_SECRET` | Server Only | Optional (Connected Apps) |
| `CANVA_OAUTH_CLIENT_ID` / `CANVA_OAUTH_CLIENT_SECRET` | Server Only | Optional (Connected Apps) |

## 7. Production Checklist

- [ ] Supabase **Authentication → Multi-Factor Authentication → TOTP** enabled.
- [ ] `OAUTH_TOKEN_ENCRYPTION_KEY` generated (`openssl rand -hex 32`) and set in Vercel environment variables.
- [ ] `NEXT_PUBLIC_SITE_URL` set to the exact production domain in Vercel.
- [ ] OAuth callback URLs registered for both production and `http://localhost:3000` on each enabled provider.
- [ ] Contact details on `/privacy` reviewed before public launch.
