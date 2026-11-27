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
5. **Supavisor Connection Pooling (10,000+ User Scale):**
   - In Supabase **Project Settings → Database**, use the **Transaction Pooler (Supavisor)** port (`6543`) if connecting any direct Postgres/ORM clients from serverless functions.
   - The `@supabase/ssr` and `@supabase/supabase-js` HTTP/PostgREST clients already pool connections through Supabase's API gateway automatically.

---

## 2. Supabase Auth URL & Google OAuth Setup

### A. Supabase Auth Redirect URLs
In Supabase Dashboard → **Authentication → URL Configuration**:
- **Site URL:** `https://your-production-domain.com` (or `http://localhost:3000` during local dev)
- **Redirect URLs (add all that apply):**
  - `http://localhost:3000/auth/callback`
  - `https://your-production-domain.com/auth/callback`
  - `https://*.vercel.app/auth/callback` (if using Vercel preview deployments)

### B. Google Cloud Console OAuth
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

## 5. Required Environment Variables Summary

| Variable | Scope | Required |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Client & Server | Yes (`http://localhost:3000` / prod URL) |
| `NEXT_PUBLIC_SUPABASE_URL` | Client & Server | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | Client & Server | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Only | Yes |
| `UPSTASH_REDIS_REST_URL` | Server Only | Production |
| `UPSTASH_REDIS_REST_TOKEN` | Server Only | Production |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Client | Optional (Anti-bot) |
| `TURNSTILE_SECRET_KEY` | Server Only | Optional (Anti-bot) |
