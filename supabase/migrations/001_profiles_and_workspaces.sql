-- Migration 001: Profiles & Workspaces for ZEVRA Multi-Pillar Platform
-- Preserves existing public.member_applications table in supabase/schema.sql.

-- 1. Profiles table linked 1:1 to auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  username text not null unique,
  avatar_url text,
  role text not null default 'member' check (role in ('member', 'mentor', 'admin')),
  plan_tier text not null default 'free' check (plan_tier in ('free', 'pro', 'enterprise')),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email on public.profiles (email);
create index if not exists idx_profiles_username on public.profiles (username);

-- 2. Workspaces table (each user gets a default "My ZEVRA" workspace shared across all 8 pillars)
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  slug text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_id, slug)
);

create index if not exists idx_workspaces_owner_id on public.workspaces (owner_id);

-- 3. Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- 4. Privilege-escalation guard: block non-service_role updates to role, plan_tier, or email
create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if jwt_role is distinct from 'service_role' then
    if new.role is distinct from old.role then
      raise exception 'Forbidden: role cannot be modified by client requests.';
    end if;
    if new.plan_tier is distinct from old.plan_tier then
      raise exception 'Forbidden: plan_tier cannot be modified by client requests.';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Forbidden: email cannot be modified directly on profiles.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_privileged_fields on public.profiles;
create trigger trg_protect_profile_privileged_fields
  before update on public.profiles
  for each row
  execute function public.protect_profile_privileged_fields();

-- 5. Collision-proof auto-provisioning on auth.users insert (Email + Google OAuth)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  raw_avatar text;
  base_slug text;
  id_suffix text;
  final_username text;
begin
  raw_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  raw_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );

  base_slug := lower(regexp_replace(split_part(coalesce(new.email, 'member'), '@', 1), '[^a-z0-9]+', '-', 'g'));
  base_slug := trim(both '-' from base_slug);
  if base_slug = '' then
    base_slug := 'member';
  end if;
  base_slug := left(base_slug, 20);

  id_suffix := substr(replace(new.id::text, '-', ''), 1, 6);
  final_username := base_slug || '-' || id_suffix;

  insert into public.profiles (id, email, full_name, username, avatar_url)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    raw_name,
    final_username,
    raw_avatar
  )
  on conflict (id) do nothing;

  insert into public.workspaces (owner_id, name, slug, is_default)
  values (
    new.id,
    'My ZEVRA',
    'my-zevra',
    true
  )
  on conflict (owner_id, slug) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 6. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can update own safe profile fields" on public.profiles;
create policy "Users can update own safe profile fields"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can view own workspaces" on public.workspaces;
create policy "Users can view own workspaces"
  on public.workspaces
  for select
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Users can create own workspaces" on public.workspaces;
create policy "Users can create own workspaces"
  on public.workspaces
  for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update own workspaces" on public.workspaces;
create policy "Users can update own workspaces"
  on public.workspaces
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Users can delete non-default own workspaces" on public.workspaces;
create policy "Users can delete non-default own workspaces"
  on public.workspaces
  for delete
  to authenticated
  using (auth.uid() = owner_id and is_default = false);
