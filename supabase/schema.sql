-- ZEVRA Member Applications Table
-- Run this once in your Supabase Dashboard -> SQL Editor

create table if not exists public.member_applications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  register_number text not null unique,
  programme text not null,
  interest text not null check (
    interest in (
      'Artificial intelligence',
      'Software development',
      'Research',
      'Not sure yet'
    )
  ),
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'rejected')
  ),
  created_at timestamptz not null default now()
);

-- Index for fast sorting by newest applications & filtering by status/interest
create index if not exists idx_member_applications_created_at
  on public.member_applications (created_at desc);

create index if not exists idx_member_applications_interest
  on public.member_applications (interest);

-- Protect student emails and register numbers from public browser queries.
-- Inserts go through the Next.js server route (/api/join) using SUPABASE_SERVICE_ROLE_KEY.
alter table public.member_applications enable row level security;
