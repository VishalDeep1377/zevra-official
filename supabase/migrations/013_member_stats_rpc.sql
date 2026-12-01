-- Migration 013: Safe Aggregate Member Stats & Community Author Lookup RPCs
-- Keeps strict RLS on public.profiles (auth.uid() = id) and public.member_applications (no anon/auth SELECT)
-- while exposing zero-PII aggregate counts and safe public author display fields.

-- 1. Aggregate member & applicant counts for Homepage & Dashboard Telemetry
create or replace function public.get_member_stats()
returns table (
  profiles_count bigint,
  applications_count bigint,
  approved_applications_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    (select count(*)::bigint from public.profiles) as profiles_count,
    (select count(*)::bigint from public.member_applications) as applications_count,
    (select count(*)::bigint from public.member_applications where status = 'approved') as approved_applications_count;
$$;

revoke all on function public.get_member_stats() from public;
grant execute on function public.get_member_stats() to anon, authenticated;

-- 2. Safe public author lookup for Community posts, reviews, squads, mentors & arena hosts
create or replace function public.get_public_community_authors(p_user_ids uuid[])
returns table (
  id uuid,
  username text,
  full_name text,
  avatar_url text,
  member_number bigint,
  role text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.username,
    p.full_name,
    p.avatar_url,
    p.member_number,
    p.role
  from public.profiles p
  where p.id = any(p_user_ids);
$$;

revoke all on function public.get_public_community_authors(uuid[]) from public;
grant execute on function public.get_public_community_authors(uuid[]) to authenticated;
