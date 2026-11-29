-- Migration 012: Knowledge Vault v2 (8-Pillar Liquid Glass Storage Engine)
-- Safely evolves public.knowledge_vault_items without losing existing rows.

alter table public.knowledge_vault_items
  add column if not exists pillar_key text,
  add column if not exists item_type text not null default 'note',
  add column if not exists content_md text,
  add column if not exists byte_size integer not null default 0,
  add column if not exists is_pinned boolean not null default false,
  add column if not exists source_url text,
  add column if not exists dedupe_key text,
  add column if not exists updated_at timestamptz not null default now();

-- Relax legacy constraints so all 8 pillars and rich item types can be stored
alter table public.knowledge_vault_items
  alter column summary drop not null;

alter table public.knowledge_vault_items
  drop constraint if exists knowledge_vault_items_item_kind_check;

-- Backfill existing rows from legacy columns
update public.knowledge_vault_items
set
  pillar_key = coalesce(pillar_key, source_pillar),
  item_type = coalesce(nullif(item_type, 'note'), item_kind, 'note'),
  content_md = coalesce(content_md, payload->>'contentMd'),
  updated_at = coalesce(updated_at, created_at)
where pillar_key is null or content_md is null;

alter table public.knowledge_vault_items
  alter column pillar_key set not null;

alter table public.knowledge_vault_items
  drop constraint if exists knowledge_vault_items_pillar_key_check;

alter table public.knowledge_vault_items
  add constraint knowledge_vault_items_pillar_key_check
  check (
    pillar_key in (
      'intelligence',
      'discovery',
      'learning',
      'development',
      'creativity',
      'research',
      'automation',
      'community'
    )
  );

-- Automatic UTF-8 byte_size calculation + legacy column sync trigger
create or replace function public.vault_items_normalize_and_size()
returns trigger
language plpgsql
as $$
begin
  new.pillar_key := coalesce(new.pillar_key, new.source_pillar);
  new.source_pillar := new.pillar_key;

  new.item_type := coalesce(nullif(trim(new.item_type), ''), nullif(trim(new.item_kind), ''), 'note');
  if new.item_kind is null or trim(new.item_kind) = '' then
    new.item_kind := case
      when new.item_type in ('discovery_search', 'prompt', 'research_note', 'portfolio_item') then new.item_type
      else 'research_note'
    end;
  end if;

  new.summary := coalesce(new.summary, '');
  new.payload := coalesce(new.payload, '{}'::jsonb);
  new.tags := coalesce(new.tags, '{}'::text[]);

  new.byte_size :=
    octet_length(coalesce(new.title, '')) +
    octet_length(coalesce(new.summary, '')) +
    octet_length(coalesce(new.content_md, '')) +
    octet_length(coalesce(new.payload::text, '{}'));

  if tg_op = 'UPDATE' then
    new.updated_at := now();
  else
    new.updated_at := coalesce(new.updated_at, now());
  end if;

  return new;
end;
$$;

drop trigger if exists trg_vault_items_normalize_and_size on public.knowledge_vault_items;
create trigger trg_vault_items_normalize_and_size
  before insert or update on public.knowledge_vault_items
  for each row
  execute function public.vault_items_normalize_and_size();

-- Recompute byte_size on existing rows
update public.knowledge_vault_items
set updated_at = coalesce(updated_at, created_at);

-- Indexes for fast pillar filtering, pinning, and deduplicated upserts
create unique index if not exists idx_vault_items_user_dedupe
  on public.knowledge_vault_items (user_id, dedupe_key)
  where dedupe_key is not null;

create index if not exists idx_vault_items_user_pillar_key_created
  on public.knowledge_vault_items (user_id, pillar_key, created_at desc);

create index if not exists idx_vault_items_user_pinned
  on public.knowledge_vault_items (user_id, is_pinned, created_at desc);

-- Ensure UPDATE RLS policy exists alongside SELECT, INSERT, DELETE
drop policy if exists "Users can update own vault items" on public.knowledge_vault_items;
create policy "Users can update own vault items"
  on public.knowledge_vault_items
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
