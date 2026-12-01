-- Migration 014: Add host_id, status, created_at to community_events & status to community_event_submissions
-- Fixes PGRST204 ("Could not find the 'host_id' column of 'community_events' in the schema cache")
-- and adds INSERT RLS policy so authenticated builders can publish events to Arena.

alter table public.community_events
  add column if not exists host_id uuid references public.profiles (id) on delete set null,
  add column if not exists status text not null default 'active'
    check (status in ('active', 'upcoming', 'completed', 'cancelled')),
  add column if not exists created_at timestamptz not null default now();

create index if not exists idx_community_events_host
  on public.community_events (host_id, created_at desc);

alter table public.community_event_submissions
  add column if not exists status text not null default 'submitted'
    check (status in ('submitted', 'reviewed', 'winner', 'disqualified'));

drop policy if exists "Authenticated users can create community events" on public.community_events;
create policy "Authenticated users can create community events"
  on public.community_events for insert to authenticated
  with check (auth.uid() = host_id);

drop policy if exists "Hosts can update own community events" on public.community_events;
create policy "Hosts can update own community events"
  on public.community_events for update to authenticated
  using (auth.uid() = host_id)
  with check (auth.uid() = host_id);

alter table public.community_events
  drop constraint if exists community_events_event_type_check;

alter table public.community_events
  add constraint community_events_event_type_check
  check (event_type in ('hackathon', 'innovation_challenge', 'club_event', 'challenge', 'event'));

notify pgrst, 'reload schema';
