# Changelog

All notable changes to the **ZEVRA Website & Platform** are documented in this file.

---

## [2026-11-29] — In-App Notifications, Settings Hub & Account Menu

### Added
- **In-App Notifications System (`864f65e`):**
  - Core server service under `features/notifications/` (`types.ts`, `schemas.ts`, `registry.ts`, `preferences.ts`, `channels.ts`, `notify.ts`) with fail-closed optional category checks, fail-open security alerts, `23505` dedupe handling, sanitized plain-text templates, and a disabled no-op `email` channel seam.
  - API routes under `app/api/notifications/` (`GET /api/notifications` with merged cursor pagination & capped `unreadCount`, `POST /api/notifications/read`, `POST /api/notifications/archive`, `DELETE /api/notifications/[id]`, `GET/PATCH /api/notifications/preferences`, `POST /api/notifications/test`) and admin announcement publishing (`POST /api/admin/announcements`).
  - Rate-limit tiers in `lib/ratelimit/index.ts`: `notificationsRead` (`120/1m`), `notificationsMutation` (`30/5m`), `notificationsPrefs` (`20/10m`), `notificationsTest` (`3/10m`), and `adminAnnouncements` (`5/10m`).
  - **Settings Notifications Tab** (`features/settings/components/NotificationsTab.tsx`, `?tab=notifications`): honesty banner driven by `emailConfigured`, master `"In-app alerts"` switch, locked Security alerts row, Tool completion & Product announcements toggles with optimistic rollback, and test notification trigger.
  - **Notification Center & Top-Bar Bell** (`app/(dashboard)/dashboard/notifications/page.tsx`, `NotificationsCenter.tsx`, `NotificationBell.tsx`, `notifications.css`): Liquid Glass UI with category filter bar, Unread toggle, Today/Yesterday/Earlier grouping, severity orbs + labels, archive/delete, `99+` champagne-gold badge, Supabase Realtime (`INSERT`) subscription, and 60s visibility-aware polling fallback.
- **Settings Hub APIs & UI (`afe7e0d`, `aa0f70d`):**
  - Security APIs (`app/api/settings/security/*`: password update with AAL2 check, email change request, MFA log, session sign-out / global sign-out, login activity with lazy session fallback) and `features/settings/services/activity-logger.ts` (IP masking, UA summary, JWT `session_id` extraction).
  - Connected Apps OAuth 2.0 backend & UI (`features/settings/oauth/crypto.ts` AES-256-GCM, `providers.ts` for GitHub, Google Drive, Notion, Canva, and `app/api/settings/integrations/*` connect/callback/sync/disconnect).
  - Privacy & Data Controls (`app/api/settings/privacy/*`, JSON data export, chat/prompt history clearing, uploaded PDF deletion, `app/api/settings/account/delete/route.ts`, `app/privacy/page.tsx`, and privacy enforcement in `app/api/intelligence/chat/route.ts` and `app/api/intelligence/memories/extract/route.ts`).
  - **Account Menu** (`features/settings/AccountMenu.tsx`, `account-menu.css`): Liquid Glass top-bar dropdown with plan tier badge, `Ctrl/Cmd+Shift+,` settings shortcut, `Learn more` submenu, keyboard navigation, and `POST /auth/signout` flow.

### Fixed
- **Settings Tab Bar Collapse:** Added `flex-shrink: 0` on `.zd-set-tabs-scroll` and `.zd-set-header` in `features/settings/settings.css` so the 4-tab bar does not collapse to `0px` height on tall panels.
- **Account Menu Backdrop & Submenu Clipping:** Raised `.zd-menu-popover` / `.zd-menu-submenu` opacity over dashboard cards, changed desktop popover `overflow` to `visible` so the side submenu is not clipped, added a `10px` hover bridge, and stabilized `onCloseMenu` via ref so opening the menu does not immediately re-close.
- **Notification Bell Popover Stacking & 360px Layout:** Closed `NotificationBell` on outside `focusin` and `Cmd/Ctrl+K`, and adjusted mobile popover positioning (`right: -44px`).

### Database Migrations
- `supabase/migrations/009_settings_oauth_privacy.sql`: `user_connected_apps` (column-level `SELECT` allowlist excluding encrypted tokens), `user_privacy_settings`, `user_login_activity` (90-day / 100-row pruning trigger), and `set_settings_updated_at()`.
- `supabase/migrations/010_notifications.sql`: `notifications` (column-scoped `UPDATE`, 90-day prune trigger, `supabase_realtime` enrollment), `notification_preferences` (column-level `INSERT`/`UPDATE` grants + `security_enabled = true` check + reserved email columns), `product_announcements`, and `product_announcement_reads`.

### Documentation (`b147ac4`)
- Updated `docs/SETUP_AUTH_AND_SCALE.md` with migrations `003`–`009`, TOTP MFA setup, Connected Apps OAuth 2.0 setup, settings rate-limit tiers, environment variable summary, and production checklist.
- Added `NOTIFICATIONS_PLAN.md`, `SETTINGS_HUB_PLAN.md`, and `SETTINGS_HUB_VERIFICATION.md`.

---

## [2026-11-28] — Security Headers, Intelligence Hub & Builder Profile

### Added
- **Builder Profile (`6aa7007`):** Member profile workspace (`BuilderProfileWorkspace.tsx`), public `/u/[username]` profile route, avatar upload (`app/api/profile/avatar`), and `supabase/migrations/008_member_profile_core.sql`.
- **ZEVRA Intelligence Command Center (`67ca430`, `e8762dc`):** Multi-model free-tier router, RAG PDF upload/chunking/embeddings (`005_intelligence_hub.sql`), daily token quota (`006_user_token_quota.sql`), voice dictation (`VoiceMicButton.tsx`), task plans, memories, prompt history, and artifact export.
- **Discovery UI & Cloudflare Turnstile (`40a3dbc`, `a676ade`, `69706d1`, `bc7abab`):** Discovery workspace UI refinements, web navigation bar updates, and Turnstile anti-bot integration.

### Fixed
- **Microphone Permission Policy (`52bcf57`, `8768dfd`):** Updated `Permissions-Policy` in `lib/security/headers.ts` to `microphone=(self)` (from `microphone=()`) so same-origin voice dictation in ZEVRA Intelligence is permitted while third-party origins remain blocked.

---

## [2026-11-27] — Core Platform, Auth, Discovery & Liquid Glass Dashboard

### Added
- **Liquid Glass Dashboard & Legal Pages (`d322c5a`, `8575aba`, `481e77c`):** Dashboard shell (`DashboardShell.tsx`, `SidebarNav.tsx`, `TopBar.tsx`, `CommandPalette.tsx`), 3D ZEVRA emblem, PWA manifest/install flow, and `/privacy` + `/terms` pages (`001_profiles_and_workspaces.sql`, `002_pillar_activity_and_audit_logs.sql`).
- **OAuth Login & Callback (`150add1`, `ee5a98d`, `be883cb`, `92085f8`):** Google and GitHub OAuth sign-in flow, GitHub email scope, and `/auth/callback` error surfacing.
- **Discovery Hub & Knowledge Vault (`985f334`):** 7-agent Gemini Discovery pipeline (`003_discovery_hub.sql`) and Knowledge Vault (`004_knowledge_vault.sql`).

### Fixed
- **PWA Cache, Turnstile & Venue (`12743e6`, `1009bbc`):** Cache-busted artifact image, PWA cache cleanup, Turnstile token reset, and venue copy fix.
