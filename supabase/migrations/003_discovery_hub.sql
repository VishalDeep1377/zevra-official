-- Migration 003: Pillar 02 (ZEVRA Discovery) — Verified Catalog, Workflows, Bookmarks & Agent Runs
-- Enforces "Zero Fake-Free" pricing tiers (no boolean is_free column) and strict RLS.

-- 1. Verified AI Tools & Models Catalog
create table if not exists public.discovery_items (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  vendor text not null,
  item_type text not null check (item_type in ('tool', 'model')),
  category text not null,
  tagline text not null,
  official_url text not null,
  pricing_url text,
  privacy_url text,
  pricing_tier text not null check (
    pricing_tier in ('truly_free', 'open_source', 'freemium', 'free_trial_only', 'paid_only')
  ),
  free_plan_limits jsonb not null default '{}'::jsonb,
  capabilities jsonb not null default '{}'::jsonb,
  paid_starts_at_usd numeric,
  api_input_per_1m numeric,
  api_output_per_1m numeric,
  privacy_profile jsonb not null default '{}'::jsonb,
  reliability_score int not null default 80 check (reliability_score between 0 and 100),
  docs_quality_score int not null default 80 check (docs_quality_score between 0 and 100),
  trending_score numeric not null default 0,
  release_date date,
  last_verified_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    to_tsvector(
      'english',
      coalesce(name, '') || ' ' ||
      coalesce(vendor, '') || ' ' ||
      coalesce(category, '') || ' ' ||
      coalesce(tagline, '')
    )
  ) stored
);

create index if not exists idx_discovery_items_search
  on public.discovery_items using gin (search_vector);

create index if not exists idx_discovery_items_tier_type_trend
  on public.discovery_items (pricing_tier, item_type, trending_score desc);

alter table public.discovery_items enable row level security;

drop policy if exists "Authenticated users can read discovery catalog" on public.discovery_items;
create policy "Authenticated users can read discovery catalog"
  on public.discovery_items
  for select
  to authenticated
  using (true);

-- 2. Curated Multi-Tool Free Workflows
create table if not exists public.discovery_workflows (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  task_slug text not null,
  description text not null,
  steps jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_discovery_workflows_task
  on public.discovery_workflows (task_slug);

alter table public.discovery_workflows enable row level security;

drop policy if exists "Authenticated users can read discovery workflows" on public.discovery_workflows;
create policy "Authenticated users can read discovery workflows"
  on public.discovery_workflows
  for select
  to authenticated
  using (true);

-- 3. User Bookmarks (strictly user-scoped)
create table if not exists public.discovery_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_slug text not null,
  created_at timestamptz not null default now(),
  unique (user_id, item_slug)
);

create index if not exists idx_discovery_bookmarks_user_created
  on public.discovery_bookmarks (user_id, created_at desc);

alter table public.discovery_bookmarks enable row level security;

drop policy if exists "Users can view own discovery bookmarks" on public.discovery_bookmarks;
create policy "Users can view own discovery bookmarks"
  on public.discovery_bookmarks
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own discovery bookmarks" on public.discovery_bookmarks;
create policy "Users can insert own discovery bookmarks"
  on public.discovery_bookmarks
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own discovery bookmarks" on public.discovery_bookmarks;
create policy "Users can delete own discovery bookmarks"
  on public.discovery_bookmarks
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 4. 7-Agent Run History (strictly user-scoped)
create table if not exists public.discovery_agent_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid references public.workspaces (id) on delete set null,
  query text not null,
  filters jsonb not null default '{}'::jsonb,
  agent_trace jsonb not null default '[]'::jsonb,
  final_result jsonb not null default '{}'::jsonb,
  cached boolean not null default false,
  total_duration_ms int,
  created_at timestamptz not null default now()
);

create index if not exists idx_discovery_agent_runs_user_created
  on public.discovery_agent_runs (user_id, created_at desc);

alter table public.discovery_agent_runs enable row level security;

drop policy if exists "Users can view own discovery agent runs" on public.discovery_agent_runs;
create policy "Users can view own discovery agent runs"
  on public.discovery_agent_runs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own discovery agent runs" on public.discovery_agent_runs;
create policy "Users can insert own discovery agent runs"
  on public.discovery_agent_runs
  for insert
  to authenticated
  with check (auth.uid() = user_id);
