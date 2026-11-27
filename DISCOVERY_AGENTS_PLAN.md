# ZEVRA Pillar 02 (`02 Discovery`) — 7-Agent Multi-Agent System Plan

> **Status:** Awaiting explicit user approval before installing packages, running migrations, or editing application code.  
> **Scope:** Strictly limited to **Pillar 02 (`02 Discovery` — `/dashboard/discovery`)**, `.env.example`, `lib/ratelimit/index.ts`, `features/discovery/`, `app/api/discovery/`, and `supabase/migrations/003_discovery_hub.sql` + `supabase/seed/discovery_seed.sql`.  
> **Zero-Touch Guarantees:** No modifications to Pillars `01`, `03`–`08`, `/login`, `/signup`, `DashboardShell.tsx`, `SidebarNav.tsx`, `TopBar.tsx`, `PillarWorkspaceShell.tsx`, `lib/pillars/registry.ts`, or `/dashboard/page.tsx`.

---

## 1. Inspected Repository Baseline

- **Framework & Deps (`package.json`):** Next.js `^15.1.12`, React `19.0.0`, TypeScript `5.7.3`, Zod `^4.6.7`, `@upstash/ratelimit` `^2.2.3`, `@upstash/redis` `^1.41.1`, `@supabase/ssr` `^0.12.7`, `@supabase/supabase-js` `^2.119.2`, `lucide-react` `^1.82.0`.
- **Package to Install (after approval):** `@google/genai` (official Google Gen AI TypeScript SDK).
- **Dashboard Shell Constraint (`app/(dashboard)/dashboard.css`):** On desktop (`>= 1180px`), `.zd-content` uses `overflow: hidden; min-height: 0; display: flex; flex-direction: column; padding: 0;`. Therefore, Pillar 02's root container (`.zd-disc-shell`) will manage its own internal vertical scroll (`flex: 1 1 auto; min-height: 0; overflow-y: auto;`) so the 7-agent pipeline, comparison table, and catalog directory scroll cleanly inside the Liquid Glass cockpit without clipping or leaking styles.
- **Rate Limiter (`lib/ratelimit/index.ts`):** Uses `TIER_CONFIGS`, `RateLimitTier`, Upstash Redis sliding-window in production, and a dev in-memory fallback. We will add `discoveryAgents` (`12 requests / 10 m` per `user_id`) and export a reusable `getRedisClient()` helper for query/link caching.
- **Existing Migrations (`supabase/migrations/001_*.sql`, `002_*.sql`):** `pillar_activity_logs` requires `(user_id, workspace_id, pillar_key, action, metadata)` with `user_id -> public.profiles(id)` and `workspace_id -> public.workspaces(id)`.

---

## 2. Environment Configuration (`.env.example`)

Add server-only Gemini configuration (never `NEXT_PUBLIC_`):

```env
# =========================================================
# Google Gemini API (Server-Only — Free Tier Multi-Agent)
# =========================================================
GEMINI_API_KEY=
GEMINI_FLASH_MODEL=gemini-3.8-flash
GEMINI_FLASH_LITE_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODEL=gemini-3.6-flash
```

---

## 3. Exact Files to Create & Update

### Updated Files
1. `package.json` — Add `@google/genai`.
2. `.env.example` — Add `GEMINI_API_KEY`, `GEMINI_FLASH_MODEL`, `GEMINI_FLASH_LITE_MODEL`, `GEMINI_FALLBACK_MODEL`.
3. `lib/ratelimit/index.ts` — Add `'discoveryAgents'` tier (`12` requests / `'10 m'` / `'rl:discovery:agents'`) and export `getRedisClient()`.
4. `features/discovery/types.ts` — Expand with `DiscoveryCatalogItem`, `DiscoveryWorkflow`, `PricingTier`, `DiscoveryBookmark`, `AgentRunRecord`, and re-export agent types.
5. `features/discovery/index.ts` — Export Pillar 02 config, types, and UI entrypoints.
6. `app/(dashboard)/dashboard/discovery/page.tsx` — Server Component loading authenticated user's `workspace_id`, initial bookmarks, and recent agent runs, rendering `<DiscoveryWorkspace />`.

### New Files
1. `supabase/migrations/003_discovery_hub.sql` — Verified catalog, curated workflows, user bookmarks, agent run history, indexes, and strict RLS.
2. `supabase/seed/discovery_seed.sql` — SQL seed with 36+ verified AI tools & models (including `free_trial_only` items like Plus AI for transparent exclusion testing).
3. `features/discovery/data/fallback-catalog.ts` — TypeScript mirror of the 36+ verified items & workflows so Pillar 02 works immediately in local dev even before running the SQL seed.
4. `features/discovery/services/catalog-repository.ts` — Queries Supabase (`discovery_items`, `discovery_workflows`, `discovery_bookmarks`, `discovery_agent_runs`) with seamless fallback to `fallback-catalog.ts` if tables are not yet seeded/migrated.
5. `features/discovery/agents/types.ts` — Shared `DiscoveryBlackboard`, `AgentId` (`1..7`), `AgentEvent`, `FinalDiscoveryReport`.
6. `features/discovery/agents/gemini-client.ts` — `@google/genai` wrapper with `responseMimeType: 'application/json'`, Zod validation, `429`/`503` retry + model fallback chain, and graceful deterministic fallback.
7. `features/discovery/agents/01-task-understanding.ts` — Agent 01 (`gemini-3.5-flash-lite`).
8. `features/discovery/agents/02-tool-discovery.ts` — Agent 02 (Deterministic Supabase/Fallback Catalog + Workflow Graph).
9. `features/discovery/agents/03-capability-verifier.ts` — Agent 03 (Deterministic Spec & Capacity Auditor).
10. `features/discovery/agents/04-free-plan-auditor.ts` — Agent 04 (Zero Fake-Free Enforcer & Restriction Matrix).
11. `features/discovery/agents/05-option-ranker.ts` — Agent 05 (`gemini-3.8-flash` Strategist & 2-Step Workflow Composer).
12. `features/discovery/agents/06-limitation-critic.ts` — Agent 06 (`gemini-3.5-flash-lite` Adversarial Critic).
13. `features/discovery/agents/07-official-link-verifier.ts` — Agent 07 (DB URL Whitelist + Redis-cached `HEAD` reachability).
14. `features/discovery/agents/orchestrator.ts` — Coordinates Agents 01 → 07 on the shared blackboard, emits SSE events, reads/writes 6h Redis result cache, and persists run logs.
15. `app/api/discovery/agents/run/route.ts` — `POST` SSE streaming endpoint.
16. `app/api/discovery/catalog/route.ts` — `GET` verified directory endpoint (filter by type, pricing tier, category, search query).
17. `app/api/discovery/bookmarks/route.ts` — `GET` / `POST` / `DELETE` authenticated user bookmarks.
18. `features/discovery/discovery.css` — Pure semantic `.zd-disc-*` Liquid Glass styles scoped strictly to Pillar 02.
19. `features/discovery/components/DiscoveryWorkspace.tsx` — Main client workspace (`7-Agent Matchmaker` | `Verified Directory` toggle, prompt bar, quick demo chips, history/bookmarks).
20. `features/discovery/components/MissionControlStrip.tsx` — Live 7-node pipeline stepper + expandable **Inspect Agent Handoff Trace** accordion.
21. `features/discovery/components/VerdictPanel.tsx` — Task Understanding chips, Recommended Options + 2-Step Free Workflow card, Free-Plan Restrictions comparison table, Excluded `free_trial_only` audit pill, and Agent 06 Limitations box.
22. `features/discovery/components/VerifiedDirectory.tsx` — Filterable catalog cards with pricing truth badges, official links, and bookmark toggles.

---

## 4. SQL Schema (`supabase/migrations/003_discovery_hub.sql`)

- **`public.discovery_items`**:
  - `id` UUID PK (`gen_random_uuid()`), `slug` TEXT UNIQUE NOT NULL, `name` TEXT NOT NULL, `vendor` TEXT NOT NULL, `item_type` TEXT CHECK (`item_type IN ('tool', 'model')`)
  - `category` TEXT NOT NULL, `tagline` TEXT NOT NULL, `official_url` TEXT NOT NULL, `pricing_url` TEXT, `privacy_url` TEXT
  - `pricing_tier` TEXT NOT NULL CHECK (`pricing_tier IN ('truly_free', 'open_source', 'freemium', 'free_trial_only', 'paid_only')`) — **zero boolean `is_free` column**
  - `free_plan_limits` JSONB NOT NULL DEFAULT `'{}'::jsonb` (`summary`, `max_pdf_pages`, `max_file_mb`, `daily_or_monthly_credits`, `watermark`, `export_formats`, `commercial_use`, `requires_credit_card`)
  - `capabilities` JSONB NOT NULL DEFAULT `'{}'::jsonb` (`tasks[]`, `input_formats[]`, `output_formats[]`, `context_window_tokens`, `beginner_friendly`, `open_source`, `license`)
  - `paid_starts_at_usd` NUMERIC, `api_input_per_1m` NUMERIC, `api_output_per_1m` NUMERIC
  - `privacy_profile` JSONB NOT NULL DEFAULT `'{}'::jsonb` (`trains_on_user_data`, `retention_summary`)
  - `reliability_score` INT CHECK (`0..100`), `docs_quality_score` INT CHECK (`0..100`), `trending_score` NUMERIC, `release_date` DATE, `last_verified_at` TIMESTAMPTZ
  - `search_vector` GENERATED ALWAYS AS (`to_tsvector('english', coalesce(name,'') || ' ' || coalesce(vendor,'') || ' ' || coalesce(category,'') || ' ' || coalesce(tagline,''))`) STORED
  - Indexes: GIN on `search_vector`, B-tree on `(pricing_tier, item_type, trending_score DESC)`.
- **`public.discovery_workflows`**:
  - `id` UUID PK, `slug` TEXT UNIQUE NOT NULL, `title` TEXT NOT NULL, `task_slug` TEXT NOT NULL, `description` TEXT NOT NULL, `steps` JSONB NOT NULL (ordered array of `{ stepOrder, itemSlug, role, handoffNote }`), `created_at` TIMESTAMPTZ.
- **`public.discovery_bookmarks`**:
  - `id` UUID PK, `user_id` UUID NOT NULL REFERENCES `public.profiles(id) ON DELETE CASCADE`, `item_slug` TEXT NOT NULL, `created_at` TIMESTAMPTZ, `UNIQUE (user_id, item_slug)`.
- **`public.discovery_agent_runs`**:
  - `id` UUID PK, `user_id` UUID NOT NULL REFERENCES `public.profiles(id) ON DELETE CASCADE`, `workspace_id` UUID REFERENCES `public.workspaces(id) ON DELETE SET NULL`, `query` TEXT NOT NULL, `filters` JSONB NOT NULL DEFAULT `'{}'::jsonb`, `agent_trace` JSONB NOT NULL DEFAULT `'[]'::jsonb`, `final_result` JSONB NOT NULL, `cached` BOOLEAN NOT NULL DEFAULT false, `total_duration_ms` INT, `created_at` TIMESTAMPTZ.
- **RLS:**
  - `discovery_items` & `discovery_workflows`: RLS enabled; `SELECT` allowed for `authenticated`; writes restricted to `service_role`.
  - `discovery_bookmarks` & `discovery_agent_runs`: RLS enabled; `SELECT`, `INSERT`, `DELETE` scoped to `auth.uid() = user_id`.

---

## 5. Gemini Flash Free-Tier Quota Safeguards

1. **Hybrid 3+4 Split:** Only 3 LLM calls per uncached search:
   - Agent 01 (`gemini-3.5-flash-lite`)
   - Agent 05 (`gemini-3.8-flash`)
   - Agent 06 (`gemini-3.5-flash-lite`)
   - Agents 02, 03, 04, and 07 use **0 LLM tokens** (deterministic DB/policy/whitelist).
2. **Retry & Fallback Chain (`gemini-client.ts`):**
   - On `429 RESOURCE_EXHAUSTED` or `503`: 1 jittered backoff retry (`400ms–900ms`), then automatic downgrade:
     `GEMINI_FLASH_MODEL` (`gemini-3.8-flash`) → `GEMINI_FALLBACK_MODEL` (`gemini-3.6-flash`) → `GEMINI_FLASH_LITE_MODEL` (`gemini-3.5-flash-lite`).
   - If all Gemini models are rate-limited or `GEMINI_API_KEY` is unset, Agents 01, 05, and 06 fall back seamlessly to deterministic keyword/rule-based synthesis from the verified catalog—never throwing an unhandled 500.
3. **Upstash Redis Caching & Rate Limiting:**
   - **Rate limit:** `12` agent runs per `10 minutes` per authenticated `user_id` (`discoveryAgents` tier).
   - **Query cache:** Normalized `(query + filters)` SHA-256 key in Redis (`discovery:report:v1:<hash>`, TTL `6 hours`) returns cached `FinalDiscoveryReport` with **0 Gemini calls** while still streaming instant trace events to the UI.
   - **Link check cache:** Redis key `discovery:url-check:v1:<hash>` (TTL `24 hours`) with `2000ms` `AbortSignal.timeout` `HEAD` check.

---

## 6. SSE Streaming Contract (`POST /api/discovery/agents/run`)

- **Request Body (Zod-validated):**
  ```json
  {
    "query": "I need a free AI tool to create a presentation from a 100-page PDF.",
    "filters": {
      "budgetPolicy": "strict_free",
      "beginnerFriendlyOnly": false
    }
  }
  ```
- **Auth & Limits:** Requires `supabase.auth.getUser()` (`401` if unauthenticated) and `checkRateLimit('discoveryAgents', user.id)` (`429` with `Retry-After` if exceeded).
- **Response Headers:** `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`.
- **SSE Events:**
  - `event: agent_start` → `{ agentNumber: 1..7, name: string, status: 'running', message: string, modelUsed: string }`
  - `event: agent_complete` → `{ agentNumber: 1..7, name: string, status: 'done', durationMs: number, summary: string, modelUsed: string, tracePayload: unknown }`
  - `event: final_report` → `{ report: FinalDiscoveryReport, cached: boolean, totalDurationMs: number, runId?: string }`
  - `event: error` → `{ message: string, code: string, retryable: boolean }`

---

## 7. Verification Plan (Executed After Approval)

1. `npx tsc --noEmit` and `npm run lint` (0 errors).
2. `npm run build` (0 errors; clean routes).
3. End-to-end verification of the 7-agent orchestrator on `"I need a free AI tool to create a presentation from a 100-page PDF."` confirming:
   - Agent 01 extracts `100-page PDF`, `presentation`, `strict_free`, `excludeFreeTrials: true`.
   - Agent 04 explicitly excludes `free_trial_only` items (e.g., Plus AI) into `rejectedAsNotFree`.
   - Agent 05 recommends a **2-Step Free Workflow** (NotebookLM / Gemini Free → Gamma / Canva Free) + ranked single tools.
   - Agent 06 surfaces honest caveats; Agent 07 attaches verified catalog URLs only.
4. `git status` diff check confirming zero modifications outside Pillar 02 scope.
