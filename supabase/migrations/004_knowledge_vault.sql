-- Migration 004: Knowledge Vault Items (Discovery Searches, Prompts, Research Notes, Portfolio)
-- Strictly user-scoped with RLS.

create table if not exists public.knowledge_vault_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid references public.workspaces (id) on delete set null,
  source_pillar text not null check (
    source_pillar in (
      'discovery',
      'intelligence',
      'learning',
      'development',
      'creativity',
      'research',
      'automation',
      'community'
    )
  ),
  item_kind text not null check (
    item_kind in ('discovery_search', 'prompt', 'research_note', 'portfolio_item')
  ),
  title text not null,
  summary text not null,
  tags text[] not null default '{}',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_vault_items_user_pillar_created
  on public.knowledge_vault_items (user_id, source_pillar, created_at desc);

create index if not exists idx_vault_items_tags
  on public.knowledge_vault_items using gin (tags);

alter table public.knowledge_vault_items enable row level security;

drop policy if exists "Users can view own vault items" on public.knowledge_vault_items;
create policy "Users can view own vault items"
  on public.knowledge_vault_items
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own vault items" on public.knowledge_vault_items;
create policy "Users can insert own vault items"
  on public.knowledge_vault_items
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own vault items" on public.knowledge_vault_items;
create policy "Users can delete own vault items"
  on public.knowledge_vault_items
  for delete
  to authenticated
  using (auth.uid() = user_id);
