-- Migration 006: Persistent 24-Hour Per-User Token Quota (16,000 tokens / 24h)
-- Tamper-proof: authenticated users can only SELECT their own row; mutations run via SECURITY DEFINER RPCs.

create table if not exists public.user_token_quotas (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  email text not null,
  tokens_used int not null default 0 check (tokens_used >= 0),
  token_limit int not null default 16000 check (token_limit > 0),
  window_started_at timestamptz not null default now(),
  resets_at timestamptz not null default (now() + interval '24 hours'),
  updated_at timestamptz not null default now()
);

alter table public.user_token_quotas enable row level security;

drop policy if exists "Users can view own token quota" on public.user_token_quotas;
create policy "Users can view own token quota"
  on public.user_token_quotas
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Read + auto-reset (if 24h window expired) for the current authenticated user
create or replace function public.get_user_token_quota()
returns table (
  tokens_used int,
  token_limit int,
  remaining int,
  resets_at timestamptz,
  is_exhausted boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_row public.user_token_quotas%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select email into v_email from public.profiles where id = v_uid;

  insert into public.user_token_quotas (user_id, email)
  values (v_uid, coalesce(v_email, v_uid::text || '@users.zevra.local'))
  on conflict (user_id) do nothing;

  select * into v_row
  from public.user_token_quotas
  where user_id = v_uid
  for update;

  if now() >= v_row.resets_at then
    update public.user_token_quotas
    set
      tokens_used = 0,
      window_started_at = now(),
      resets_at = now() + interval '24 hours',
      updated_at = now()
    where user_id = v_uid
    returning * into v_row;
  end if;

  return query select
    v_row.tokens_used,
    v_row.token_limit,
    greatest(0, v_row.token_limit - v_row.tokens_used),
    v_row.resets_at,
    (v_row.tokens_used >= v_row.token_limit);
end;
$$;

-- Atomically check & consume tokens under FOR UPDATE row lock
create or replace function public.consume_user_tokens(p_tokens int)
returns table (
  allowed boolean,
  tokens_used int,
  token_limit int,
  remaining int,
  resets_at timestamptz,
  is_exhausted boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_row public.user_token_quotas%rowtype;
  v_delta int := greatest(0, coalesce(p_tokens, 0));
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select email into v_email from public.profiles where id = v_uid;

  insert into public.user_token_quotas (user_id, email)
  values (v_uid, coalesce(v_email, v_uid::text || '@users.zevra.local'))
  on conflict (user_id) do nothing;

  select * into v_row
  from public.user_token_quotas
  where user_id = v_uid
  for update;

  if now() >= v_row.resets_at then
    update public.user_token_quotas
    set
      tokens_used = 0,
      window_started_at = now(),
      resets_at = now() + interval '24 hours',
      updated_at = now()
    where user_id = v_uid
    returning * into v_row;
  end if;

  if v_row.tokens_used >= v_row.token_limit then
    return query select
      false,
      v_row.tokens_used,
      v_row.token_limit,
      0,
      v_row.resets_at,
      true;
    return;
  end if;

  if v_delta > 0 then
    update public.user_token_quotas
    set
      tokens_used = least(v_row.token_limit, v_row.tokens_used + v_delta),
      updated_at = now()
    where user_id = v_uid
    returning * into v_row;
  end if;

  return query select
    true,
    v_row.tokens_used,
    v_row.token_limit,
    greatest(0, v_row.token_limit - v_row.tokens_used),
    v_row.resets_at,
    (v_row.tokens_used >= v_row.token_limit);
end;
$$;
