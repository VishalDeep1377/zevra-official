-- Migration 002: Cross-Pillar Activity Logs & Security Auth Audit Logs
-- Optimized with composite B-tree indexes for 10,000+ active users.

-- 1. Cross-pillar activity history for MY ZEVRA
create table if not exists public.pillar_activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  pillar_key text not null check (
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
  ),
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_pillar_activity_user_created
  on public.pillar_activity_logs (user_id, created_at desc);

create index if not exists idx_pillar_activity_workspace_pillar_created
  on public.pillar_activity_logs (workspace_id, pillar_key, created_at desc);

alter table public.pillar_activity_logs enable row level security;

drop policy if exists "Users can view own pillar activity" on public.pillar_activity_logs;
create policy "Users can view own pillar activity"
  on public.pillar_activity_logs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own pillar activity" on public.pillar_activity_logs;
create policy "Users can insert own pillar activity"
  on public.pillar_activity_logs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

-- 2. Security Auth Audit Logs (server/service_role write & read only)
create table if not exists public.auth_audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  event_type text not null,
  ip_hash text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists idx_auth_audit_user_created
  on public.auth_audit_logs (user_id, created_at desc);

create index if not exists idx_auth_audit_event_created
  on public.auth_audit_logs (event_type, created_at desc);

alter table public.auth_audit_logs enable row level security;
-- Intentionally no client SELECT/INSERT policies on auth_audit_logs; managed strictly via service_role.
