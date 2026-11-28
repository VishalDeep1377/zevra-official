# Pillar 01 (`01 Intelligence` — ZEVRA AI Command Center) — 20-Feature Free-Tier Implementation Plan

> **Status:** Awaiting explicit user approval before installing packages, running migrations, or editing code.  
> **Scope:** Strictly limited to **Pillar 01 (`01 Intelligence` — `/dashboard/intelligence`)**, `.env.example`, `lib/ratelimit/index.ts`, `features/intelligence/`, `app/api/intelligence/`, and `supabase/migrations/005_intelligence_hub.sql`.  
> **Zero-Touch Guarantees:** No modifications to Pillars `02`–`08`, `/login`, `/signup`, `DashboardShell.tsx`, `SidebarNav.tsx`, `TopBar.tsx`, `PillarWorkspaceShell.tsx`, `lib/pillars/registry.ts`, `/dashboard/page.tsx`, or migrations `001`–`004`.

---

## 1. Inspected Repository Baseline

- **Dashboard Context (`lib/dashboard/context.ts`):** `getDashboardContext()` provides `{ userId, profile, workspace }` (with a `'default-workspace'` fallback string if `workspaces` is unseeded — all DB writes will guard `workspace_id` to `null` when `'default-workspace'`).
- **Desktop Viewport Budget (`app/(dashboard)/dashboard.css`):** `.zd-content` on `>= 1180px` has `flex: 1 1 auto; min-height: 0; overflow: hidden; display: flex; flex-direction: column; padding: 0;`.
- **Existing Migrations (`supabase/migrations/`):** `001_profiles_and_workspaces.sql`, `002_pillar_activity_and_audit_logs.sql`, `003_discovery_hub.sql`, and `004_knowledge_vault.sql` already exist. Therefore, the Intelligence Hub migration will be **`supabase/migrations/005_intelligence_hub.sql`**.
- **SDK & Validation (`package.json`, `features/discovery/agents/gemini-client.ts`):** `@google/genai` and `zod@^4.6.7` are already installed; all new structured Gemini calls will use Zod v4 (`z.toJSONSchema(schema)`, 2-arg `z.record(z.string(), ...)`, `.issues`).

---

## 2. Space-Maximized 2-Pane Liquid Glass Layout Budget

No second permanent left sidebar will be added (preserving 100% width on `1280px`–`1440px` screens):
1. **Slim Single-Row Interior Control Bar (`.zd-intel-toolbar`, `height: 50px`):**
   - **Left:** Sliding 3-tab Liquid Glass Segmented Switcher (`display: grid; grid-template-columns: repeat(3, 1fr);` with `translateX` frosted pill): **`Command Chat`** | **`Compare Models`** | **`Task Planner`**.
   - **Right:** Multi-Model Picker (`Gemini 3.8 Flash`, `Gemini 3.5 Flash-Lite`, `Groq GPT-OSS 120B`, `Groq Qwen 3.8 27B`, `OpenRouter Free`), Response Mode Pill (`Developer`, `Beginner`, `Professional`, `Academic`, `Creative`), `History & Prompts` Slide-Over Drawer trigger, and Right Inspector Collapse Toggle (expands chat to 100% width).
2. **Main 2-Pane Spatial Cockpit (`flex: 1; min-height: 0; grid-template-columns: minmax(0, 1fr) 310px; gap: 14px;`):**
   - **Left 68% — Active Command Stage:**
     - Empty/Welcome state with **"Continue Working"** resume card + 4 starter intent chips (*Analyze PDF & Build Deck*, *Debug Code*, *Web Research Report*, *Plan a Full Project*).
     - Streaming conversation cards with Smart Intent badge + 1-click workflow chip, Markdown + syntax-highlighted code blocks with inline Code Assistant (`Copy`, `Explain`, `Debug`, `Optimize`, `Live HTML/SVG Preview`), clickable `[PDF · p.X]` & `[Web · Source]` citation pills, inline `Verify Claims` strip (`Supported` / `Needs Context` / `Unverified`), embedded Document/Slide Artifact preview (`Export PDF / DOCX / PPTX / MD`), and Web Speech Synthesis `Play / Stop` readout.
     - Anchored bottom `.zd-intel-composer` with file/image chips, `PDF`, `Image`, `Web`, `Memory`, `Doc/Slides` controls, Voice Mic Orb (Web Speech API + Groq Whisper fallback), and brushed-gold **Send** CTA with specular sheen.
   - **Right 32% (`310px`) — Floating Context & Task Inspector:**
     - Individual checkboxes for workspace PDFs, images, Conversation Memory (with expandable view/edit/delete manager), and Web Research + live **Context Token Budget Bar**.
     - Live Task Plan checklist with progress ring + `"Execute Next Step →"`, plus quick tab to inspect retrieved PDF RAG chunks.
   - **Zero Bright Scrollbars:** `.zd-intel-*` scroll regions use `scrollbar-width: none` / hidden webkit scrollbars.

---

## 3. Packages & Environment Configuration

### Packages to Install (After Approval)
- `unpdf` (serverless-safe per-page PDF text extraction)
- `jspdf` (PDF export)
- `docx` (native `.docx` export)
- `pptxgenjs` (native `.pptx` slide deck export with ZEVRA obsidian/gold master)
- `react-markdown`, `remark-gfm`, `rehype-highlight` (Markdown & syntax highlighting)

### `.env.example` Additions (Server-Only)
- `GEMINI_EMBEDDING_MODEL=gemini-embedding-001`
- `GROQ_API_KEY=`, `GROQ_PRIMARY_MODEL=openai/gpt-oss-120b`, `GROQ_SECONDARY_MODEL=qwen/qwen3.8-27b`, `GROQ_WHISPER_MODEL=whisper-large-v3-turbo`
- `TAVILY_API_KEY=`
- `OPENROUTER_API_KEY=`, `OPENROUTER_FREE_MODEL=openrouter/free`

### Rate Limiting (`lib/ratelimit/index.ts`)
Add 4 Upstash sliding-window tiers (`'10 m'`):
- `intelligenceChat`: `25` req / `10 m`
- `intelligenceCompare`: `10` req / `10 m`
- `intelligenceUpload`: `10` req / `10 m`
- `intelligenceVerify`: `12` req / `10 m`

---

## 4. SQL Schema & pgvector RAG (`supabase/migrations/005_intelligence_hub.sql`)

- `CREATE EXTENSION IF NOT EXISTS vector;`
- **Tables (all with strict RLS `auth.uid() = user_id` and composite B-tree indexes `(user_id, workspace_id, updated_at DESC)` / `(thread_id, created_at ASC)`):**
  1. `public.intelligence_threads`
  2. `public.intelligence_messages`
  3. `public.intelligence_documents`
  4. `public.intelligence_document_chunks` (`embedding vector(768)` + `USING hnsw (embedding vector_cosine_ops)`) + `match_intelligence_chunks(query_embedding vector(768), match_count int, filter_user_id uuid, filter_doc_ids uuid[])` RPC scoped by `user_id = auth.uid()` and `document_id = ANY(filter_doc_ids)`
  5. `public.intelligence_artifacts` (`'document' | 'presentation' | 'code'`)
  6. `public.intelligence_task_plans`
  7. `public.intelligence_memories`
  8. `public.intelligence_prompt_history`

---

## 5. Free-Tier Multi-Model Routing, RAG & Export Architecture

- **Unified Model Router (`features/intelligence/services/model-router.ts`):**
  - Supports Gemini (`@google/genai`), GroqCloud OpenAI-compatible API, and OpenRouter Free API.
  - Automatic `429` / `503` / missing-key fallback chain (`selected model` → `Gemini 3.8 Flash` → `Gemini 3.5 Flash-Lite` → `Groq GPT-OSS 120B` → graceful deterministic notice).
  - Vision auto-routing: if an image attachment is present, routes to vision-capable `gemini-3.8-flash`.
- **RAG Chunking & Embedding (`features/intelligence/services/rag.ts`):**
  - `unpdf` per-page extraction (max 15MB / 150 pages) → ~800-char chunks with 120-char overlap → batch embeddings via `gemini-embedding-001` (`outputDimensionality: 768`).
  - Graceful non-fatal fallback if `005_intelligence_hub.sql` hasn't been applied yet (in-memory/session document context warning).
- **Web Research (`features/intelligence/services/web-search.ts`):**
  - Tavily Basic Search (`TAVILY_API_KEY`) cached in Upstash Redis (`intelligence:tavily:v1:<hash>`, 6h TTL).
- **Exporters (`features/intelligence/export/exporters.ts`):**
  - Client-side styled `.pdf` (`jspdf`), `.docx` (`docx`), `.pptx` (`pptxgenjs` dark obsidian/champagne-gold slide master), and `.md`.

---

## 6. Three Verifiable Build Milestones

### Milestone 1 — Core Workbench, Multi-Model Chat, Modes, Memory, Voice & History
- **Install & Config:** Install packages, update `.env.example`, `lib/ratelimit/index.ts`, create `supabase/migrations/005_intelligence_hub.sql`.
- **Backend:** `types.ts`, `services/model-router.ts`, `services/intent.ts`, `services/modes.ts`, `services/repository.ts`, `app/api/intelligence/chat/route.ts` (SSE `runtime = 'nodejs'`, `maxDuration = 60`, `'X-Accel-Buffering': 'no'`, `request.signal` abort handling), `app/api/intelligence/threads/route.ts`, `app/api/intelligence/memories/route.ts`, `app/api/intelligence/prompts/route.ts`, `app/api/intelligence/voice/transcribe/route.ts`.
- **UI:** `features/intelligence/intelligence.css` (`.zd-intel-*` 2-pane spatial cockpit), `IntelligenceWorkspace.tsx`, `CommandChatPane.tsx`, `ContextInspector.tsx`, `HistoryPromptsDrawer.tsx`, `VoiceMicButton.tsx`, `app/(dashboard)/dashboard/intelligence/page.tsx`.
- **Verify:** `npx tsc --noEmit`, `npm run lint`, `npm run build`.

### Milestone 2 — PDF pgvector RAG, Image Vision, Tavily Web Research & Answer Verification
- **Backend:** `services/rag.ts`, `services/web-search.ts`, `app/api/intelligence/documents/upload/route.ts`, `app/api/intelligence/documents/route.ts`, `app/api/intelligence/verify/route.ts`; wire RAG + Vision + Tavily + Citations into `POST /api/intelligence/chat`.
- **UI:** Interactive PDF/Image upload chips, Context Controls checkboxes + live Token Budget Bar, clickable `[PDF · p.X]` & `[Web · Source]` citations, RAG chunk inspector tab, and inline `Verify Claims` strip (`Supported` / `Needs Context` / `Unverified`).
- **Verify:** `npx tsc --noEmit`, `npm run lint`, `npm run build`.

### Milestone 3 — Document & Slide Generator, PDF/DOCX/PPTX/MD Exports, Task Planner & Compare Arena
- **Backend:** `app/api/intelligence/artifacts/route.ts`, `app/api/intelligence/tasks/route.ts`, `app/api/intelligence/compare/route.ts` (concurrent `Promise.allSettled()` across 2–3 free models), `features/intelligence/export/exporters.ts`.
- **UI:** `ArtifactPreviewCard.tsx` (Document + Slide Carousel + PDF/DOCX/PPTX/MD export buttons + Code Assistant `Explain / Debug / Optimize / Live HTML-SVG Preview`), `CompareModelsPane.tsx` (2–3 model arena + `"Continue with Winner →"` + comparison export), `TaskPlannerPane.tsx` + right-pane Task Plan checklist & `"Continue Working"` resume card.
- **Verify:** `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `git status` scope check.
