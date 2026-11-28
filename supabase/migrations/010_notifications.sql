-- Migration 010: In-App Notifications, Preferences & Read-Through Product Announcements

-- 1. Notifications (per-user inbox)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('security', 'tool_completion', 'announcement')),
  type text not null,
  title text not null check (char_length(title) <= 120),
  body text not null check (char_length(body) <= 1000),
  link_path text check (
    link_path is null
    or (link_path like '/%' and link_path not like '//%')
  ),
  severity text not null default 'info' check (severity in ('info', 'success', 'warning', 'critical')),
  metadata jsonb not null default '{}'::jsonb,
  dedupe_key text,
  read_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id)
  where read_at is null and archived_at is null;

create unique index if not exists idx_notifications_user_dedupe
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

alter table public.notifications enable row level security;

drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications"
  on public.notifications
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can update own notification read/archive state" on public.notifications;
create policy "Users can update own notification read/archive state"
  on public.notifications
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own notifications" on public.notifications;
create policy "Users can delete own notifications"
  on public.notifications
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Lock down client writes: revoke all, then grant only SELECT, column-scoped UPDATE, and DELETE
revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at, archived_at) on public.notifications to authenticated;

-- Idempotent Supabase Realtime publication enrollment
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'notifications'
     ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end
$$;

-- Retention trigger: prune rows older than 90 days per user on insert
create or replace function public.prune_old_notifications()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.notifications
  where user_id = new.user_id
    and created_at < now() - interval '90 days';
  return new;
end;
$$;

drop trigger if exists trg_prune_old_notifications on public.notifications;
create trigger trg_prune_old_notifications
  after insert on public.notifications
  for each row execute function public.prune_old_notifications();

-- 2. Notification Preferences (in-app active; email columns reserved for future use)
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  in_app_enabled boolean not null default true,
  tool_completion_enabled boolean not null default true,
  announcements_enabled boolean not null default true,
  security_enabled boolean not null default true check (security_enabled = true),
  -- Reserved for future email channel (not exposed in UI or writable via client grants)
  email_enabled boolean not null default false,
  weekly_summary_enabled boolean not null default false,
  weekly_summary_day smallint check (weekly_summary_day is null or (weekly_summary_day between 0 and 6)),
  timezone text,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

revoke all on public.notification_preferences from anon, authenticated;
grant select on public.notification_preferences to authenticated;
grant insert (user_id, in_app_enabled, tool_completion_enabled, announcements_enabled, security_enabled)
  on public.notification_preferences to authenticated;
grant update (in_app_enabled, tool_completion_enabled, announcements_enabled)
  on public.notification_preferences to authenticated;

drop policy if exists "Users can view own notification preferences" on public.notification_preferences;
create policy "Users can view own notification preferences"
  on public.notification_preferences
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own notification preferences" on public.notification_preferences;
create policy "Users can insert own notification preferences"
  on public.notification_preferences
  for insert
  to authenticated
  with check (auth.uid() = user_id and security_enabled = true);

drop policy if exists "Users can update own notification preferences" on public.notification_preferences;
create policy "Users can update own notification preferences"
  on public.notification_preferences
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and security_enabled = true);

drop trigger if exists trg_notification_preferences_updated_at on public.notification_preferences;
create trigger trg_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_settings_updated_at();

-- 3. Product Announcements (read-through broadcast; admin-authored server-side only)
create table if not exists public.product_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 120),
  body text not null check (char_length(body) <= 2000),
  link_path text check (
    link_path is null
    or (link_path like '/%' and link_path not like '//%')
  ),
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_product_announcements_published
  on public.product_announcements (published_at desc);

alter table public.product_announcements enable row level security;

drop policy if exists "Authenticated users can view active announcements" on public.product_announcements;
create policy "Authenticated users can view active announcements"
  on public.product_announcements
  for select
  to authenticated
  using (
    published_at <= now()
    and (expires_at is null or expires_at > now())
  );

revoke all on public.product_announcements from anon, authenticated;
grant select on public.product_announcements to authenticated;

-- 4. Per-User Read/Archive State for Read-Through Announcements
create table if not exists public.product_announcement_reads (
  user_id uuid not null references public.profiles (id) on delete cascade,
  announcement_id uuid not null references public.product_announcements (id) on delete cascade,
  read_at timestamptz,
  archived_at timestamptz,
  primary key (user_id, announcement_id)
);

alter table public.product_announcement_reads enable row level security;

revoke all on public.product_announcement_reads from anon, authenticated;
grant select, insert on public.product_announcement_reads to authenticated;
grant update (read_at, archived_at) on public.product_announcement_reads to authenticated;

drop policy if exists "Users can view own announcement reads" on public.product_announcement_reads;
create policy "Users can view own announcement reads"
  on public.product_announcement_reads
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own announcement reads" on public.product_announcement_reads;
create policy "Users can insert own announcement reads"
  on public.product_announcement_reads
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own announcement reads" on public.product_announcement_reads;
create policy "Users can update own announcement reads"
  on public.product_announcement_reads
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
