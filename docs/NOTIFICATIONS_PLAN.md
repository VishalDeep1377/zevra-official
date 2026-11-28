# ZEVRA Notifications System — Implementation Plan (In-App Only)

> **Status:** Phase 0 Plan — awaiting user **"APPROVED"** before creating migration `010`, installing nothing (zero new dependencies), or writing any feature code.
> **Scope:** In-app notification center, top-bar bell with live unread badge, settings preferences tab, security alerts, verified tool-completion events, admin-authored announcements, and a non-sending future-email seam. **No email provider, SMTP, or outbound email calls.**

---

## 1. File Tree

### Create
- `supabase/migrations/010_notifications.sql` — `notifications`, `notification_preferences`, `product_announcements`, `product_announcement_reads`, RLS, column grants, realtime publication, 90-day retention trigger.
- `features/notifications/types.ts` — Shared TypeScript interfaces (`NotificationCategory`, `NotificationSeverity`, `NotificationRecord`, `NotificationPreferences`, `AnnouncementItem`, API payloads).
- `features/notifications/registry.ts` — Canonical event definitions (`type` -> category, default severity, title/body builders, locked flags).
- `features/notifications/preferences.ts` — Server helper `canDeliverInApp(userId, category)` (fail-closed for optional categories, fail-open for `security`).
- `features/notifications/channels.ts` — Future-email seam (`deliver(channel, notification)` interface, active `in_app` implementation, registered no-op `email` channel).
- `features/notifications/notify.ts` — Server-only `notify({ userId, type, data, dedupeKey })` helper using admin client, dedupe (`23505` = success), never throws.
- `features/notifications/NotificationBell.tsx` — Client bell button with `99+` badge, 8-item popover, Mark all read, Supabase Realtime (`INSERT`) + 60s polling fallback.
- `features/notifications/notifications.css` — Pure semantic CSS under `.zd-notif-*` (no Tailwind, reduced motion, hidden dark scrollbar, 360px safe).
- `features/notifications/components/NotificationsCenter.tsx` — Full notification center UI (category chips, Unread toggle, Today/Yesterday/Earlier grouping, archive/delete, paged loading).
- `features/settings/components/NotificationsTab.tsx` — 4th Settings tab (`?tab=notifications`): honesty banner, master switch, category rows (locked Security row), test button, link to `/dashboard/notifications`.
- `app/(dashboard)/dashboard/notifications/page.tsx` — Thin server route rendering `<NotificationsCenter />`.
- `app/api/notifications/route.ts` — `GET` cursor-paginated feed + `unreadCount` (merges `notifications` + read-through `product_announcements`).
- `app/api/notifications/read/route.ts` — `POST` mark `ids` or `all: true` read (handles both `notifications` and `product_announcement_reads`).
- `app/api/notifications/archive/route.ts` — `POST` archive `ids` or `all: true`.
- `app/api/notifications/[id]/route.ts` — `DELETE` owner-scoped notification deletion.
- `app/api/notifications/preferences/route.ts` — `GET` / `PATCH` user preferences (strict Zod; rejects `security_enabled: false` and ignores/rejects reserved email columns).
- `app/api/notifications/test/route.ts` — `POST` send one `info` test notification to current user.
- `app/api/admin/announcements/route.ts` — `POST` admin-only (`profiles.role === 'admin'`) plain-text announcement creation.
- `NOTIFICATIONS_VERIFICATION.md` — Final Phase N5 manual verification checklist (created in N5).

### Modify (Explicitly Scoped)
- `lib/ratelimit/index.ts` — Add 5 tiers: `notificationsRead`, `notificationsMutation`, `notificationsPrefs`, `notificationsTest`, `adminAnnouncements`.
- `features/settings/components/SettingsHub.tsx` — Add 4th tab (`notifications`) with sliding thumb & 360px horizontal scroll/compact layout.
- `features/settings/settings.css` — Update `.zd-set-tabs` / `.zd-set-tab-thumb` for 4 equal columns + 360px responsiveness + `.zd-set-*` lock/banner styles.
- `features/dashboard/TopBar.tsx` — **N4 GATE (`"APPROVED BELL"` required):** replace static bell `<button>` + `.zd-notif-dot` with `<NotificationBell userId={profile.id} />` (import + usage swap only).
- **Event Hook Files (N5 — explicit approval required before editing):**
  - `app/auth/callback/route.ts` — New-device sign-in alert check alongside `logUserLoginActivity`.
  - `app/api/settings/security/activity/route.ts` — Lazy fallback new-device alert check when logging missing `sign_in` row.
  - `app/api/settings/security/password/route.ts` — Emit `password_changed` security notification.
  - `app/api/settings/security/email/route.ts` — Emit `email_change_requested` security notification.
  - `app/api/settings/security/mfa/log/route.ts` — Emit `mfa_enrolled` / `mfa_removed` security notification.
  - `app/api/settings/security/sessions/route.ts` — Emit `sign_out_all` security notification.
  - `app/api/settings/integrations/[provider]/sync/route.ts` — Emit `integration_expired` security warning when sync marks app `expired`.
  - `app/api/intelligence/documents/upload/route.ts` — Emit `pdf_indexed` / `pdf_failed` tool-completion notification.
  - `app/api/intelligence/tasks/route.ts` — Emit `task_plan_completed` tool-completion notification when all steps become `done`.
  - `app/api/discovery/agents/run/route.ts` — Emit `discovery_run_completed` / `discovery_run_failed` tool-completion notification.
- **Compliance & Docs (N5):**
  - `app/privacy/page.tsx` — Add 90-day notification retention & "in-app only, no email" note.
  - `features/settings/components/PrivacyDataTab.tsx` — Add notification retention mention in the data retention copy.
  - `app/api/settings/privacy/export/route.ts` — Export `notifications`, `notification_preferences`, and `product_announcement_reads`.
  - `docs/SETUP_AUTH_AND_SCALE.md` — Document migration `010`, rate-limit tiers, and deferred email status.

### Untouched (Hard Constraints)
- `features/profile/*`, `app/(dashboard)/dashboard/profile/page.tsx`, `app/u/[username]/page.tsx`
- Pillars `01`–`08` UI (`features/discovery/*`, `features/intelligence/*`, `features/vault/*`, etc.)
- `app/(auth)/login/*`, `app/(auth)/signup/*`
- `features/dashboard/DashboardShell.tsx`, `features/dashboard/SidebarNav.tsx`
- `app/(dashboard)/dashboard/page.tsx`
- `supabase/migrations/001_*` through `009_*`
- `package.json` (zero new packages)

---

## 2. Full SQL for Migration `010_notifications.sql`

```sql
-- Migration 010: In-App Notifications, Preferences & Read-Through Product Announcements

-- 1. Notifications (per-user inbox)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('security', 'tool_completion', 'announcement')),
  type text not null,
  title text not null,
  body text not null,
  link_path text check (
    link_path is null
    or (link_path like '/%' and link_path not like '//%')
  ),
  severity text not null default 'info' check (severity in ('info', 'success', 'warning', 'critical')),
  metadata jsonb not null default '{}'::jsonb,
  dedupe_key text,
  read_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id)
  where read_at is null and archived_at is null;

create unique index if not exists idx_notifications_user_dedupe
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

alter table public.notifications enable row level security;

drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications"
  on public.notifications
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can update own notification read/archive state" on public.notifications;
create policy "Users can update own notification read/archive state"
  on public.notifications
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own notifications" on public.notifications;
create policy "Users can delete own notifications"
  on public.notifications
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Lock down client writes: revoke all, then grant only SELECT, column-scoped UPDATE, and DELETE
revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at, archived_at) on public.notifications to authenticated;

-- Idempotent Supabase Realtime publication enrollment
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'notifications'
     ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end
$$;

-- Retention trigger: prune rows older than 90 days per user on insert
create or replace function public.prune_old_notifications()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.notifications
  where user_id = new.user_id
    and created_at < now() - interval '90 days';
  return new;
end;
$$;

drop trigger if exists trg_prune_old_notifications on public.notifications;
create trigger trg_prune_old_notifications
  after insert on public.notifications
  for each row execute function public.prune_old_notifications();

-- 2. Notification Preferences (in-app active; email columns reserved for future use)
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  in_app_enabled boolean not null default true,
  tool_completion_enabled boolean not null default true,
  announcements_enabled boolean not null default true,
  security_enabled boolean not null default true check (security_enabled = true),
  -- Reserved for future email channel (not exposed in UI or writable via preferences API)
  email_enabled boolean not null default false,
  weekly_summary_enabled boolean not null default false,
  weekly_summary_day smallint check (weekly_summary_day is null or (weekly_summary_day between 0 and 6)),
  timezone text,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

drop policy if exists "Users can view own notification preferences" on public.notification_preferences;
create policy "Users can view own notification preferences"
  on public.notification_preferences
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own notification preferences" on public.notification_preferences;
create policy "Users can insert own notification preferences"
  on public.notification_preferences
  for insert
  to authenticated
  with check (auth.uid() = user_id and security_enabled = true);

drop policy if exists "Users can update own notification preferences" on public.notification_preferences;
create policy "Users can update own notification preferences"
  on public.notification_preferences
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and security_enabled = true);

drop trigger if exists trg_notification_preferences_updated_at on public.notification_preferences;
create trigger trg_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_settings_updated_at();

-- 3. Product Announcements (read-through broadcast; admin-authored server-side only)
create table if not exists public.product_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  link_path text check (
    link_path is null
    or (link_path like '/%' and link_path not like '//%')
  ),
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_product_announcements_published
  on public.product_announcements (published_at desc);

alter table public.product_announcements enable row level security;

drop policy if exists "Authenticated users can view active announcements" on public.product_announcements;
create policy "Authenticated users can view active announcements"
  on public.product_announcements
  for select
  to authenticated
  using (
    published_at <= now()
    and (expires_at is null or expires_at > now())
  );

revoke all on public.product_announcements from anon, authenticated;
grant select on public.product_announcements to authenticated;

-- 4. Per-User Read/Archive State for Read-Through Announcements
create table if not exists public.product_announcement_reads (
  user_id uuid not null references public.profiles (id) on delete cascade,
  announcement_id uuid not null references public.product_announcements (id) on delete cascade,
  read_at timestamptz,
  archived_at timestamptz,
  primary key (user_id, announcement_id)
);

alter table public.product_announcement_reads enable row level security;

drop policy if exists "Users can view own announcement reads" on public.product_announcement_reads;
create policy "Users can view own announcement reads"
  on public.product_announcement_reads
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own announcement reads" on public.product_announcement_reads;
create policy "Users can insert own announcement reads"
  on public.product_announcement_reads
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own announcement reads" on public.product_announcement_reads;
create policy "Users can update own announcement reads"
  on public.product_announcement_reads
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

> **Retention choice:** An `AFTER INSERT` trigger (`prune_old_notifications`) matching `009_settings_oauth_privacy.sql` (`prune_user_login_activity`). It requires zero external cron jobs or `pg_cron` setup, runs scoped to `new.user_id` using `idx_notifications_user_created`, and keeps storage bounded per user.

---

## 3. Category Matrix

| Category | Key | In-App Default | Master Off Behavior | User-Editable? | UI Note |
|---|---|---|---|---|---|
| **Master Switch** | `in_app_enabled` | `true` | Silences `tool_completion` and `announcement` | Yes | Top toggle in Notifications tab |
| **Security Alerts** | `security_enabled` | `true` | **Stays ON** (cannot be silenced) | **Locked (`false` rejected at DB + API)** | Lock icon + `"Security alerts can't be turned off."` |
| **Tool Completion** | `tool_completion_enabled` | `true` | Silenced when master is off | Yes | PDF indexing, task plans, discovery agent runs |
| **Product Announcements** | `announcements_enabled` | `true` | Silenced when master is off | Yes | Admin-published platform updates |

---

## 4. Real Events Available Today (Verified in Codebase)

| Category | Event Key | Exact File & Line | Async / Sync | Notes |
|---|---|---|---|---|
| `security` | `password_changed` | `app/api/settings/security/password/route.ts:73` | Sync POST | After `logUserLoginActivity(...)` |
| `security` | `email_change_requested` | `app/api/settings/security/email/route.ts:61` | Sync POST | After `logUserLoginActivity(...)` |
| `security` | `mfa_enrolled` / `mfa_removed` | `app/api/settings/security/mfa/log/route.ts:31` | Sync POST | After `logUserLoginActivity(...)` |
| `security` | `sign_out_all` | `app/api/settings/security/sessions/route.ts:32` | Sync POST | Before global `signOut` |
| `security` | `new_device_sign_in` | `app/auth/callback/route.ts:32` & `app/api/settings/security/activity/route.ts:50` | Sync GET | Compares `summarizeUserAgent(ua)` against prior `sign_in` rows in `user_login_activity`. **Rule:** skip if user has `0` prior `sign_in` rows (first login); emit only if `user_agent_summary` has never appeared in prior `sign_in` rows; dedupe `new_device:${slug}:${YYYY-MM-DD}`. |
| `security` | `integration_expired` | `app/api/settings/integrations/[provider]/sync/route.ts:91-94,103` | Sync POST | When refresh fails or token missing & status flips to `'expired'`. Dedupe `integration_expired:${provider}:${YYYY-MM-DD}`. |
| `tool_completion` | `pdf_indexed` | `app/api/intelligence/documents/upload/route.ts:149` | Long-running sync POST (`maxDuration = 60`) | After `intelligence_document_chunks` insert succeeds |
| `tool_completion` | `pdf_failed` | `app/api/intelligence/documents/upload/route.ts:138` | Long-running sync POST | When `chunkErr` marks `intelligence_documents.status = 'failed'` |
| `tool_completion` | `task_plan_completed` | `app/api/intelligence/tasks/route.ts:285` | Sync POST/PATCH | When `nextStatus === 'completed'` (all steps `'done'`) |
| `tool_completion` | `discovery_run_completed` / `discovery_run_failed` | `app/api/discovery/agents/run/route.ts:122,128` | Long-running SSE stream | After `executeDiscoveryPipeline` resolves or throws (non-abort) |
| `announcement` | `product_announcement` | `app/api/admin/announcements/route.ts` (new) | Admin POST | Verified via `profiles.role === 'admin'` (`001_profiles_and_workspaces.sql:11`). No admin UI in this task. |

---

## 5. `notify()` Service Design

```ts
export async function notify(params: {
  userId: string;
  type: NotificationEventType;
  data?: Record<string, string | number | boolean | null>;
  dedupeKey?: string;
}): Promise<{ delivered: boolean; deduplicated?: boolean }>
```

- **Server-only:** Imports `createAdminClient()` (`@/lib/supabase/admin`). Never imported by client components.
- **Preference check (`preferences.ts`):**
  - `security` category -> **fail-open** (always returns `true`, even if DB query errors or master switch is off).
  - `tool_completion` / `announcement` -> **fail-closed** (if `notification_preferences` query errors, returns `false`; if no row exists yet, defaults to `true` since schema defaults are `true`; if `in_app_enabled === false` or category switch is `false`, returns `false`).
- **Dedupe:** Passes `dedupe_key`. Postgres unique partial index `idx_notifications_user_dedupe` returns `23505` on duplicate -> treated as `{ delivered: false, deduplicated: true }` (success, no error log).
- **Failure isolation & runtime safety:** Wrapped in `try/catch`; **never throws** to the caller. For non-critical-latency routes (`password`, `email`, `mfa`, `sessions`, `upload`, `tasks`, `discovery`, `sync`, `callback`), use Next.js 15 `after(() => notify(...))` where supported in Route Handlers, or `await notify(...)` with a fast single-row insert (no external network calls) so serverless execution doesn't drop the promise before completion. Never logs `body`, tokens, or full IPs; stores plain text only (no HTML escaping or `dangerouslySetInnerHTML`).

---

## 6. Announcements: Read-Through vs Fan-Out

- **Recommendation:** **Read-through** (`product_announcements` + `product_announcement_reads`).
- **Why:** Publishing an announcement is a single `INSERT` (`O(1)`) regardless of user count (100 or 100,000+ users), avoiding serverless timeouts, table bloat, and redundant 90-day pruning rows.
- **Visibility Window:** Shown to a user only when `published_at >= profiles.created_at`, `published_at <= now()`, `published_at >= now() - interval '30 days'`, and `(expires_at is null or expires_at > now())`.
- **Merged Feed & Cursor Ordering:** `GET /api/notifications` fetches `notifications` (where `archived_at is null`) and eligible `product_announcements` (left-joined/merged with `product_announcement_reads`, excluding `archived_at is not null`), sorts by `(sort_ts desc, id desc)` where `sort_ts` is `created_at` for notifications and `published_at` for announcements, and encodes cursor as `${sort_ts}|${id}` (filtering items strictly `< (cursor_ts, cursor_id)`).
- **Cheap `unreadCount` Query:**
  - Count `notifications` with `head: true, count: 'exact'` where `user_id = user.id`, `read_at is null`, `archived_at is null` (uses partial index `idx_notifications_user_unread`).
  - If `in_app_enabled && announcements_enabled`, fetch only `id`s of eligible `product_announcements` (bounded to last 30 days, typically < 20 rows) and `product_announcement_reads` for those IDs where `read_at is not null or archived_at is not null`, then add the count of un-acked announcement IDs. Zero full-table scans.

---

## 7. Phase N2–N5 Decisions & Amendments (Approved)

- **Preferences Upsert vs Select-Then-Update/Insert:** Because `notification_preferences` grants `UPDATE` only on `(in_app_enabled, tool_completion_enabled, announcements_enabled)` and **not** on `user_id` or `security_enabled`, a PostgREST `.upsert({ user_id, ... })` would fail with `42501` when `ON CONFLICT DO UPDATE` tries to set `user_id`. Therefore `PATCH /api/notifications/preferences` uses explicit `select -> update (3 columns only) | insert` via the user's own Supabase client (keeping RLS + column grants enforced end-to-end).
- **Bell User ID Source:** `NotificationBell.tsx` gets the current user ID from `createClient().auth.getUser()` on mount (not from `profile.id`, leaving `features/dashboard/types.ts` and `DashboardLayout` untouched) and pauses 60s fallback polling while `document.hidden` is `true`.
- **Tool Completion Thresholds:** Always notify on `pdf_failed`, `discovery_run_failed`, and `integration_expired`. Notify on `pdf_indexed`, `discovery_run_completed`, and `task_plan_completed` **only** if elapsed duration `> 30_000ms` or `request.signal.aborted` (user navigated away), deduped per document/run/plan ID.
- **New-Device Detection & Sign-In Paths:** Query prior `sign_in` rows in `user_login_activity` **before** inserting the current `sign_in` row. Active sign-in paths are `app/auth/callback/route.ts` (Google OAuth) and the lazy fallback in `app/api/settings/security/activity/route.ts`; `app/api/auth/login/route.ts` returns `410 Gone` (email/password sign-in is disabled), so no hook is needed there.
- **Test Notification:** If `in_app_enabled === false` or `tool_completion_enabled === false` (or whichever optional category the test uses — or use `tool_completion` / check prefs), `POST /api/notifications/test` returns a clear `400` / `{ ok: false, silenced: true, message: '...' }` message instead of silent success.
- **Zod Length Limits:** Match SQL constraints (`title <= 120`, `notifications.body <= 1000`, `product_announcements.body <= 2000`, `link_path` starts with `/` and not `//`).
- **Setting `role = 'admin'` for Testing:** `protect_profile_privileged_fields()` (`008_member_profile_core.sql`) blocks `role` updates unless `request.jwt.claim.role = 'service_role'`. In Supabase SQL Editor, run inside a transaction: `begin; select set_config('request.jwt.claim.role', 'service_role', true); update public.profiles set role = 'admin' where email = '...'; commit;` (without disabling the trigger).
- **`after()` Verification:** Confirmed `node_modules/next/server.d.ts:16` exports `after` (`next@15.1.12`).

---

## 7. Route Table

| Method | Path | Auth | Rate Limit (`lib/ratelimit/index.ts`) | Zod | Response |
|---|---|---|---|---|---|
| `GET` | `/api/notifications` | `getUser()` | `notificationsRead` (`120/1m`) | Query params (`cursor`, `limit`, `unread`, `category`) | `{ items, nextCursor, unreadCount }` |
| `POST` | `/api/notifications/read` | `getUser()` | `notificationsMutation` (`30/5m`) | `{ ids?: uuid[], all?: boolean }` | `{ ok: true, updated }` |
| `POST` | `/api/notifications/archive` | `getUser()` | `notificationsMutation` (`30/5m`) | `{ ids?: uuid[], all?: boolean }` | `{ ok: true, updated }` |
| `DELETE` | `/api/notifications/[id]` | `getUser()` | `notificationsMutation` (`30/5m`) | `id` UUID param | `{ ok: true }` |
| `GET` | `/api/notifications/preferences` | `getUser()` | `notificationsRead` (`120/1m`) | — | `{ preferences }` |
| `PATCH` | `/api/notifications/preferences` | `getUser()` | `notificationsPrefs` (`20/10m`) | Strict `.strict()` (`in_app_enabled`, `tool_completion_enabled`, `announcements_enabled`); rejects `security_enabled` & email fields | `{ preferences }` |
| `POST` | `/api/notifications/test` | `getUser()` | `notificationsTest` (`3/10m`) | Optional empty body | `{ ok: true, notification }` |
| `POST` | `/api/admin/announcements` | `getUser()` + `profiles.role === 'admin'` | `adminAnnouncements` (`5/10m`) | Strict (`title`, `body`, optional internal `linkPath`, optional `expiresAt`) | `201 { announcement }` |

---

## 8. Realtime Design for the Bell

- **Channel:** `supabase.channel(\`notifications:${userId}\`)` subscribing to `postgres_changes` (`event: 'INSERT'`, `schema: 'public'`, `table: 'notifications'`, `filter: \`user_id=eq.${userId}\``).
- **RLS confirmation:** Supabase Realtime enforces Postgres RLS policies (`Users can view own notifications`: `auth.uid() = user_id`) before broadcasting `INSERT` events to authenticated clients.
- **Polling fallback:** Initial fetch on mount via `GET /api/notifications?limit=8`. If `.subscribe((status) => ...)` enters `CHANNEL_ERROR`, `TIMED_OUT`, or `CLOSED`, activate a 60-second `setInterval` calling `GET /api/notifications?limit=8` (and clear it on unmount or when Realtime recovers to `SUBSCRIBED`).

---

## 9. Retention, Privacy Policy & Export Changes (Phase N5)

- **Retention:** `notifications` rows older than 90 days are pruned on insert by `trg_prune_old_notifications`.
- **`app/privacy/page.tsx` & `PrivacyDataTab.tsx`:** Document that in-app notifications are stored for up to 90 days and that ZEVRA does not send email notifications.
- **`GET /api/settings/privacy/export`:** Add `notifications` (explicit columns, 20,000 cap), `notification_preferences`, and `product_announcement_reads` using the existing `exportTable()` helper.

---

## 10. Future-Email Seam

- `features/notifications/channels.ts` defines:
  ```ts
  export type DeliveryChannel = 'in_app' | 'email';
  export interface ChannelAdapter {
    channel: DeliveryChannel;
    enabled: boolean;
    deliver(notification: NotificationRecord): Promise<void>;
  }
  export async function deliver(channel: DeliveryChannel, notification: NotificationRecord): Promise<void>
  ```
- `in_app` is active; `email` is registered with `enabled: false` and a no-op `deliver()` (zero network calls).
- Reserved DB columns in `notification_preferences`: `email_enabled`, `weekly_summary_enabled`, `weekly_summary_day`, `timezone`.

---

## 11. Risks, Assumptions, Decisions, Manual Steps & Test Checklist

- **Risks:** Concurrent `next dev` server touching `.next` during `npm run build` (must stop dev server before builds); `profiles.role = 'admin'` must be set directly in Supabase for whoever tests `POST /api/admin/announcements`.
- **Assumptions:** `set_settings_updated_at()` from migration `009` is already present in Supabase; Supabase Realtime is enabled on the project.
- **Decisions Needed:** Reply **"APPROVED"** to start **Phase N1** (`010_notifications.sql`), and later **"APPROVED BELL"** before N4 edits `TopBar.tsx`, plus approval before N5 edits the 10 hook files.
- **Manual Steps (later in N1/N5):** Apply `010_notifications.sql` in Supabase SQL Editor; verify two-user RLS isolation and live bell Realtime in browser; test 360px mobile layout.
- **Test Checklist:**
  - N2: `/tmp` verification script proving `security_enabled: false` is rejected, duplicate `dedupeKey` returns success without creating a 2nd row, and `//evil.com` / `https://x` `link_path` is rejected.
  - N3–N5: `npx tsc --noEmit`, `npm run lint`, clean `npm run build` (`BUILD_EXIT=0`), `git diff --stat` on protected files = empty.
