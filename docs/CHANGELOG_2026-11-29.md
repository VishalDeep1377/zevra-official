# ZEVRA — Engineering Changelog & Continuation Handover (2026-11-29)

This document summarizes everything built and verified on **November 29, 2026**, along with the exact continuation steps for **Knowledge Vault v2 (Phases 3 & 4)** and pending database migrations.

---

## 1. Completed Today

### A. 08 Community Sub-Route Architecture & Emerald Liquid Glass Upgrade
Split `08 Community` into 5 dedicated sub-routes with emerald Liquid Glass styling, responsive mobile layouts, and a hover-flyout navigation system:

- **Sub-Routes Created:**
  - `/dashboard/community/pulse` — Project Showcases, Ship Logs, Discussions & Q&A (`+ Ship / Post` modal with segmented switch between `Project Showcase` and `Pulse Post`).
  - `/dashboard/community/squads` — Collab Board & AI Matchmaker (`Open Squads`, `All Listings`, `My Squads`).
  - `/dashboard/community/mentors` — 1:1 Mentors & Code Reviews (inline switch in `.zd-comm-bar`, auto-selects `Code Reviews` when `?projectId=` is present).
  - `/dashboard/community/arena` — Hackathons, Innovation Challenges, Events & Verified Skill Badges.
  - `/dashboard/community/studio` — Career AI, Mock Interviewer, Coding Practice Lab & 4-Week Roadmap.
- **UI & Navigation:**
  - High-contrast obsidian text (`#031f16`) on bright emerald gradient CTAs (`#34d399` -> `#10b981` -> `#059669`), with `--comm-accent*` CSS variables scoped to both `.zd-comm-shell` and portaled `.zd-comm-modal` overlays.
  - Added desktop hover flyout (`.zd-comm-flyout`) with `createPortal`, `150ms` hover-bridge timer, `Escape` dismissal, click-dismiss, and mobile inline accordion in `features/dashboard/SidebarNav.tsx`.
  - Updated `features/dashboard/TopBar.tsx` with `COMMUNITY_SECTION_LABELS` breadcrumbs (`MY ZEVRA > 08 Community > [Pulse | Squads | Mentor | Arena | Studio]`).
  - Made all 5 Community sections mobile-responsive and aligned.
- **Verification:**
  - Synced `scripts/test-community.mjs` to validate all 5 sub-routes and zero orange token leaks in `features/community/`.

### B. 02 Discovery Mobile UX & Layout Cleanup
- Aligned Discovery mobile layout (`features/discovery/`):
  - Fixed responsive alignment for the prompt box, filter pills, and 7-agent pipeline on mobile viewports.
  - Enabled auto-expanding textarea behavior for long prompts on mobile (matching Intelligence chat input).
  - Hid the 3 quick-start preset cards (`100-Page PDF to Slides`, `Local Open-Source Coder`, `Transcribe 2-Hr Lectures`) on mobile viewports while preserving them on desktop web view.

### C. Knowledge Vault v2 (`/dashboard/vault`) — Phase 1: Database Schema, Quota Engine & API
Upgraded the Knowledge Vault backend into a unified, quota-managed 8-pillar storage engine:

- **Database Migration (`supabase/migrations/012_knowledge_vault_v2.sql`):**
  - Safely evolves `public.knowledge_vault_items` (backfilling existing rows with zero data loss):
    - Adds `pillar_key` (`'intelligence' | 'discovery' | 'learning' | 'development' | 'creativity' | 'research' | 'automation' | 'community'`), `item_type`, `content_md`, `byte_size`, `is_pinned`, `source_url`, `dedupe_key`, and `updated_at`.
    - Drops legacy restrictive `item_kind` constraint to support extensible `item_type` values (`note`, `prompt`, `thread`, `verdict`, `roadmap`, `code`, `creative_prompt`, `research_brief`, `workflow`, `career_audit`, `scorecard`, `showcase`, etc.).
    - Adds `vault_items_normalize_and_size()` `BEFORE INSERT OR UPDATE` trigger to auto-compute exact UTF-8 `byte_size`.
    - Adds unique partial index on `(user_id, dedupe_key) WHERE dedupe_key IS NOT NULL`, pillar/pinned indexes, and strict `UPDATE` RLS policy scoped to `auth.uid() = user_id`.
- **Quota & Save Helpers:**
  - `lib/vault/quota.ts`: `getUserVaultQuota()`, `computeUtf8ByteSize()`, `createEmptyPillarUsage()`, `VaultQuotaSummary`. Enforces **100 MB** (`104,857,600` bytes) / **1,000 items** for Free users and **1 GB** (`1,073,741,824` bytes) / **10,000 items** for Pro / Enterprise / Admin users.
  - `lib/vault/save-to-vault.ts`: `saveToVault()` with Zod v4 validation, quota enforcement (`VaultQuotaExceededError` -> HTTP `413`), and atomic upsert on `(user_id, dedupe_key)`.
- **Repository & API:**
  - `features/vault/types.ts`: Expanded `KnowledgeVaultItem` and `VaultSortOrder` (`'newest' | 'oldest' | 'largest'`).
  - `features/vault/services/vault-repository.ts`: `getUserVaultItems()` supporting `{ pillar, q, pinned, sort, limit }` and returning `{ items, quota, migrated }`.
  - `app/api/vault/items/route.ts`: Full `GET` (`?pillar`, `?q`, `?pinned`, `?sort`), `POST` (via `saveToVault()`), `PATCH` (`isPinned`, `title`, `tags`), and `DELETE` (`?id`, `{ ids: [] }`, `{ clearUnpinnedPillar }`).

### D. Knowledge Vault v2 (`/dashboard/vault`) — Phase 2: Warm Gold Liquid Glass UI & 8-Pillar Routes
Completed and verified Phase 2:

- **Warm Gold Liquid Glass Tokens (`features/vault/vault.css`):**
  - Scoped `--vault-accent: #f59e0b`, `--vault-accent-bright: #fbbf24`, `--vault-accent-text: #fde68a`, `--vault-accent-soft`, and `--vault-accent-border` across `.zd-vault-shell`, `.zd-vault-modal`, and `.zd-vault-drawer`.
  - Translucent Liquid Glass surfaces (`backdrop-filter: blur(24px) saturate(160%)` + `1px` specular top rims) and dark obsidian text (`#1c1202`, weight `700`) on bright gold primary CTAs.
  - Responsive mobile/tablet styles including bottom-sheet inspector drawer and modal.
- **Vault Workspace (`features/vault/components/VaultWorkspace.tsx`):**
  - **Storage Quota Header Bar:** Live `usedMB / limitMB` & `usedItems / limitItems` meter with an 8-segment pillar-colored progress bar + `+ New Note` modal.
  - **8-Pillar Storage Grid (All Storage view):** 8 Liquid Glass cards showing live item counts, formatted byte sizes, pillar accent borders, and links to `/dashboard/vault/[pillar]`.
  - **Saved Items Stream & Bulk Cleanup:** Instant search (`q`), `All` / `Pinned` segmented filter, sort selector (`Newest`, `Oldest`, `Largest`), multi-select checkboxes with `"Delete Selected"` (`Reclaim X KB/B`), and pin/delete actions.
  - **Slide-Over Inspector Drawer:** Portaled drawer displaying `summary`, `content_md`, structured `payload` JSON, tags, **Copy**, **Download `.md`**, **Download `.json`**, **Open Pillar**, **Pin/Unpin**, and **Delete**, with `Escape` key dismissal.
- **8 Dynamic Pillar Routes & Navigation:**
  - Created `app/(dashboard)/dashboard/vault/[pillar]/page.tsx` with `PILLARS` validation (`notFound()` on invalid slugs), `generateStaticParams()`, auth redirect, and `getUserVaultItems` filtering.
  - Updated `app/(dashboard)/dashboard/vault/page.tsx` with auth redirect, `initialQuota`, and `section="all"`.
  - Updated `features/dashboard/TopBar.tsx` with `VAULT_PILLAR_LABELS` breadcrumbs (`MY ZEVRA > Knowledge Vault > [01 Intelligence ... 08 Community]`).
  - Updated `features/dashboard/SidebarNav.tsx` and `app/(dashboard)/dashboard.css` with `.zd-vault-flyout` (desktop hover flyout with 9 links: `All Storage` + `01`–`08`) and `.zd-vault-nav-sublist` (mobile inline accordion).
- **Phase 2 Verification:**
  - `npx tsc --noEmit`: **Exited 0** (zero TypeScript errors).
  - `npm run build` (clean `.next`): **Exited 0** (`57/57` static pages generated; `/dashboard/vault` at `146 B / 120 kB` and `/dashboard/vault/[pillar]` at `147 B / 120 kB`).

---

## 2. How to Continue From Here

### Immediate Database Step (Required in Supabase)
1. **Apply Migration `012` in Supabase:** Run `supabase/migrations/012_knowledge_vault_v2.sql` on your Supabase project so `pillar_key`, `item_type`, `content_md`, `byte_size`, `is_pinned`, `source_url`, `dedupe_key`, `updated_at`, and the byte-size trigger are active in production.

### Next Coding Phases (Knowledge Vault v2)
2. **Proceed to Phase 3 — Cross-Pillar Save Wiring:**
   - Wire all 8 ZEVRA pillars (`01 Intelligence` through `08 Community`) to save cleanly into Knowledge Vault via `saveToVault()` (`POST /api/vault/items`) with deterministic `dedupe_key` values so re-saving updated audits, verdicts, or exports updates in place without duplicates.
   - Audit and upgrade existing save/export routes:
     - `app/api/discovery/bookmarks/route.ts`
     - `app/api/intelligence/export/route.ts`
     - `app/api/community/career/export-vault/route.ts`
3. **Proceed to Phase 4 — Final Verification, Tests & Polish:**
   - Verify end-to-end saves, deduplication, quota enforcement (`413` handling), pin/unpin, bulk delete, and mobile responsiveness across `/dashboard/vault` and `/dashboard/vault/[pillar]`.
   - Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, and any vault/community verification scripts.
