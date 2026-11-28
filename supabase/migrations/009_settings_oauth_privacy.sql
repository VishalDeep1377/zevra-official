-- Migration 009: Account & Settings Hub (Connected OAuth Apps, Privacy Controls, Login Activity)

-- Shared updated_at trigger helper
create or replace function public.set_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Connected OAuth Apps (Tokens encrypted via AES-256-GCM server-side; zero client token access)
create table if not exists public.user_connected_apps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null check (provider in ('github', 'google_drive', 'notion', 'canva')),
  status text not null default 'connected' check (status in ('connected', 'expired', 'revoked')),
  provider_account_label text,
  scopes text[] not null default '{}',
  access_token_encrypted text,
  refresh_token_encrypted text,
  token_expires_at timestamptz,
  last_synced_at timestamptz,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

create index if not exists idx_user_connected_apps_user
  on public.user_connected_apps (user_id, provider);

alter table public.user_connected_apps enable row level security;

drop policy if exists "Users can view own connected apps" on public.user_connected_apps;
create policy "Users can view own connected apps"
  on public.user_connected_apps
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own connected apps" on public.user_connected_apps;
create policy "Users can delete own connected apps"
  on public.user_connected_apps
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Column-level SELECT allowlist: revoke table-level SELECT and grant only non-token columns
revoke select on public.user_connected_apps from anon, authenticated;
grant select (
  id,
  user_id,
  provider,
  status,
  provider_account_label,
  scopes,
  token_expires_at,
  last_synced_at,
  connected_at,
  updated_at
) on public.user_connected_apps to authenticated;

drop trigger if exists trg_user_connected_apps_updated_at on public.user_connected_apps;
create trigger trg_user_connected_apps_updated_at
  before update on public.user_connected_apps
  for each row execute function public.set_settings_updated_at();

-- 2. User Privacy Settings
create table if not exists public.user_privacy_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  save_chat_history boolean not null default true,
  allow_ai_memory boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_privacy_settings enable row level security;

drop policy if exists "Users can view own privacy settings" on public.user_privacy_settings;
create policy "Users can view own privacy settings"
  on public.user_privacy_settings
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own privacy settings" on public.user_privacy_settings;
create policy "Users can insert own privacy settings"
  on public.user_privacy_settings
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own privacy settings" on public.user_privacy_settings;
create policy "Users can update own privacy settings"
  on public.user_privacy_settings
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists trg_user_privacy_settings_updated_at on public.user_privacy_settings;
create trigger trg_user_privacy_settings_updated_at
  before update on public.user_privacy_settings
  for each row execute function public.set_settings_updated_at();

-- 3. User Login & Security Activity
create table if not exists public.user_login_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  session_id text,
  event_type text not null check (
    event_type in (
      'sign_in',
      'session_refresh',
      'password_changed',
      'email_change_requested',
      'mfa_enrolled',
      'mfa_removed',
      'sign_out_all'
    )
  ),
  auth_method text,
  user_agent_summary text,
  ip_masked text,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_login_activity_user_created
  on public.user_login_activity (user_id, created_at desc);

create unique index if not exists idx_user_login_activity_session_unique
  on public.user_login_activity (user_id, session_id, event_type)
  where session_id is not null;

alter table public.user_login_activity enable row level security;

drop policy if exists "Users can view own login activity" on public.user_login_activity;
create policy "Users can view own login activity"
  on public.user_login_activity
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Retention trigger: keep latest 100 rows per user & prune rows older than 90 days
create or replace function public.prune_user_login_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.user_login_activity
  where user_id = new.user_id
    and (
      created_at < now() - interval '90 days'
      or id in (
        select id from public.user_login_activity
        where user_id = new.user_id
        order by created_at desc
        offset 100
      )
    );
  return new;
end;
$$;

drop trigger if exists trg_prune_user_login_activity on public.user_login_activity;
create trigger trg_prune_user_login_activity
  after insert on public.user_login_activity
  for each row execute function public.prune_user_login_activity();
