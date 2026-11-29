-- Migration 011: Pillar 08 — ZEVRA Community (Innovation & Career Network)
-- Covers Phases 1-4: Pulse, Code Reviews, Squads & Collab, Mentors, Arena, Career Studio.

-- 1. Community Projects (Showcases & Review Targets)
create table if not exists public.community_projects (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  tagline text not null check (char_length(tagline) between 2 and 180),
  description text not null check (char_length(description) between 10 and 4000),
  repo_url text not null check (repo_url ~* '^https?://'),
  demo_url text check (demo_url is null or demo_url = '' or demo_url ~* '^https?://'),
  tech_stack text[] not null default '{}',
  difficulty text not null default 'intermediate' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  looking_for_review boolean not null default false,
  upvotes_count integer not null default 0 check (upvotes_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_community_projects_created
  on public.community_projects (created_at desc);

create index if not exists idx_community_projects_author
  on public.community_projects (author_id, created_at desc);

create index if not exists idx_community_projects_review
  on public.community_projects (looking_for_review, created_at desc)
  where looking_for_review = true;

-- 2. Community Posts (Ship Logs, Discussions, Q&A)
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid references public.community_projects (id) on delete set null,
  post_type text not null check (post_type in ('ship_log', 'discussion', 'question')),
  title text not null check (char_length(title) between 3 and 160),
  body_md text not null check (char_length(body_md) between 5 and 6000),
  tags text[] not null default '{}',
  accepted_reply_id uuid,
  upvotes_count integer not null default 0 check (upvotes_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_community_posts_created
  on public.community_posts (created_at desc);

create index if not exists idx_community_posts_type_created
  on public.community_posts (post_type, created_at desc);

create index if not exists idx_community_posts_author
  on public.community_posts (author_id, created_at desc);

-- 3. Community Replies (with Q&A Accepted Solution support)
create table if not exists public.community_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body_md text not null check (char_length(body_md) between 2 and 4000),
  is_accepted boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_community_replies_post_created
  on public.community_replies (post_id, created_at asc);

-- Add FK from community_posts.accepted_reply_id -> community_replies.id
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'fk_community_posts_accepted_reply'
  ) then
    alter table public.community_posts
      add constraint fk_community_posts_accepted_reply
      foreign key (accepted_reply_id)
      references public.community_replies (id)
      on delete set null;
  end if;
end
$$;

-- 4. Community Code Reviews (Structured 4-point feedback)
create table if not exists public.community_code_reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.community_projects (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  architecture_score integer not null check (architecture_score between 1 and 10),
  security_notes text not null check (char_length(security_notes) between 3 and 2000),
  performance_notes text not null check (char_length(performance_notes) between 3 and 2000),
  actionable_fix_md text not null check (char_length(actionable_fix_md) between 3 and 4000),
  status text not null default 'completed' check (status in ('pending', 'completed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_community_reviews_project_created
  on public.community_code_reviews (project_id, created_at desc);

create index if not exists idx_community_reviews_reviewer
  on public.community_code_reviews (reviewer_id, created_at desc);

-- 5. Squads & Collab Listings
create table if not exists public.community_collab_listings (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid references public.community_projects (id) on delete set null,
  title text not null check (char_length(title) between 3 and 140),
  summary text not null check (char_length(summary) between 10 and 2000),
  roles_needed text[] not null default '{}',
  required_skills text[] not null default '{}',
  spots_total integer not null default 3 check (spots_total between 1 and 20),
  spots_filled integer not null default 1 check (spots_filled >= 0),
  status text not null default 'open' check (status in ('open', 'filled', 'closed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_community_collab_listings_status
  on public.community_collab_listings (status, created_at desc);

-- 6. Collaboration Requests (with Gemini AI Match Score)
create table if not exists public.community_collab_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.community_collab_listings (id) on delete cascade,
  applicant_id uuid not null references public.profiles (id) on delete cascade,
  role_applied text not null check (char_length(role_applied) between 2 and 80),
  pitch_md text not null check (char_length(pitch_md) between 10 and 2000),
  ai_match_score integer check (ai_match_score is null or (ai_match_score between 0 and 100)),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (listing_id, applicant_id)
);

create index if not exists idx_community_collab_requests_listing
  on public.community_collab_requests (listing_id, created_at desc);

-- 7. Mentors Directory
create table if not exists public.community_mentors (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  domains text[] not null default '{}',
  bio_md text not null check (char_length(bio_md) between 10 and 2000),
  max_mentees integer not null default 3 check (max_mentees between 1 and 15),
  active_mentees integer not null default 0 check (active_mentees >= 0),
  is_available boolean not null default true
);

-- 8. Mentorship Requests
create table if not exists public.community_mentorship_requests (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.community_mentors (user_id) on delete cascade,
  mentee_id uuid not null references public.profiles (id) on delete cascade,
  topic text not null check (char_length(topic) between 3 and 140),
  goal_md text not null check (char_length(goal_md) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'completed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_community_mentorship_mentor
  on public.community_mentorship_requests (mentor_id, created_at desc);

create index if not exists idx_community_mentorship_mentee
  on public.community_mentorship_requests (mentee_id, created_at desc);

-- 9. Arena Events, Hackathons & Innovation Challenges
create table if not exists public.community_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 160),
  event_type text not null check (event_type in ('event', 'hackathon', 'challenge')),
  problem_brief_md text not null check (char_length(problem_brief_md) between 10 and 6000),
  tech_tags text[] not null default '{}',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  badge_reward_slug text
);

create index if not exists idx_community_events_starts
  on public.community_events (starts_at desc);

-- 10. Arena Event Submissions & RSVPs
create table if not exists public.community_event_submissions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.community_events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  team_name text,
  repo_url text check (repo_url is null or repo_url = '' or repo_url ~* '^https?://'),
  demo_url text check (demo_url is null or demo_url = '' or demo_url ~* '^https?://'),
  notes_md text not null default '',
  verified boolean not null default false,
  score integer check (score is null or (score between 0 and 100)),
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index if not exists idx_community_event_submissions_event
  on public.community_event_submissions (event_id, created_at desc);

-- 11. Verified Skill Badges (minted onto MemberIdCard3D & /u/[username])
create table if not exists public.community_verified_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  slug text not null,
  title text not null,
  category text not null default 'skill',
  verified_via text not null,
  awarded_at timestamptz not null default now(),
  unique (user_id, slug)
);

create index if not exists idx_community_badges_user
  on public.community_verified_badges (user_id, awarded_at desc);

-- 12. Career Studio Reports
create table if not exists public.community_career_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  target_role text not null,
  resume_summary text not null default '',
  skill_gaps jsonb not null default '[]'::jsonb,
  roadmap_md text not null default '',
  recommended_roles jsonb not null default '[]'::jsonb,
  recommended_projects jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_community_career_reports_user
  on public.community_career_reports (user_id, created_at desc);

-- 13. Community Upvotes (Polymorphic target: project | post)
create table if not exists public.community_upvotes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('project', 'post')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create index if not exists idx_community_upvotes_target
  on public.community_upvotes (target_type, target_id);

-- Atomic upvote counter trigger
create or replace function public.sync_community_upvote_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  delta integer;
  t_type text;
  t_id uuid;
begin
  if (tg_op = 'INSERT') then
    delta := 1;
    t_type := new.target_type;
    t_id := new.target_id;
  elsif (tg_op = 'DELETE') then
    delta := -1;
    t_type := old.target_type;
    t_id := old.target_id;
  else
    return null;
  end if;

  if t_type = 'project' then
    update public.community_projects
      set upvotes_count = greatest(0, upvotes_count + delta)
      where id = t_id;
  elsif t_type = 'post' then
    update public.community_posts
      set upvotes_count = greatest(0, upvotes_count + delta)
      where id = t_id;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_community_upvotes_sync on public.community_upvotes;
create trigger trg_community_upvotes_sync
  after insert or delete on public.community_upvotes
  for each row execute function public.sync_community_upvote_count();

-- ==========================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================================================

alter table public.community_projects enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_replies enable row level security;
alter table public.community_code_reviews enable row level security;
alter table public.community_collab_listings enable row level security;
alter table public.community_collab_requests enable row level security;
alter table public.community_mentors enable row level security;
alter table public.community_mentorship_requests enable row level security;
alter table public.community_events enable row level security;
alter table public.community_event_submissions enable row level security;
alter table public.community_verified_badges enable row level security;
alter table public.community_career_reports enable row level security;
alter table public.community_upvotes enable row level security;

-- Projects
drop policy if exists "Community projects readable by authenticated" on public.community_projects;
create policy "Community projects readable by authenticated"
  on public.community_projects for select to authenticated using (true);

drop policy if exists "Authors can insert community projects" on public.community_projects;
create policy "Authors can insert community projects"
  on public.community_projects for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "Authors can update own community projects" on public.community_projects;
create policy "Authors can update own community projects"
  on public.community_projects for update to authenticated
  using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "Authors can delete own community projects" on public.community_projects;
create policy "Authors can delete own community projects"
  on public.community_projects for delete to authenticated using (auth.uid() = author_id);

-- Posts
drop policy if exists "Community posts readable by authenticated" on public.community_posts;
create policy "Community posts readable by authenticated"
  on public.community_posts for select to authenticated using (true);

drop policy if exists "Authors can insert community posts" on public.community_posts;
create policy "Authors can insert community posts"
  on public.community_posts for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "Authors can update own community posts" on public.community_posts;
create policy "Authors can update own community posts"
  on public.community_posts for update to authenticated
  using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "Authors can delete own community posts" on public.community_posts;
create policy "Authors can delete own community posts"
  on public.community_posts for delete to authenticated using (auth.uid() = author_id);

-- Replies
drop policy if exists "Community replies readable by authenticated" on public.community_replies;
create policy "Community replies readable by authenticated"
  on public.community_replies for select to authenticated using (true);

drop policy if exists "Authors can insert community replies" on public.community_replies;
create policy "Authors can insert community replies"
  on public.community_replies for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "Authors can update own community replies" on public.community_replies;
create policy "Authors can update own community replies"
  on public.community_replies for update to authenticated
  using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "Authors can delete own community replies" on public.community_replies;
create policy "Authors can delete own community replies"
  on public.community_replies for delete to authenticated using (auth.uid() = author_id);

-- Code Reviews
drop policy if exists "Code reviews readable by authenticated" on public.community_code_reviews;
create policy "Code reviews readable by authenticated"
  on public.community_code_reviews for select to authenticated using (true);

drop policy if exists "Reviewers can insert code reviews" on public.community_code_reviews;
create policy "Reviewers can insert code reviews"
  on public.community_code_reviews for insert to authenticated with check (auth.uid() = reviewer_id);

drop policy if exists "Reviewers can update own code reviews" on public.community_code_reviews;
create policy "Reviewers can update own code reviews"
  on public.community_code_reviews for update to authenticated
  using (auth.uid() = reviewer_id) with check (auth.uid() = reviewer_id);

-- Collab Listings
drop policy if exists "Collab listings readable by authenticated" on public.community_collab_listings;
create policy "Collab listings readable by authenticated"
  on public.community_collab_listings for select to authenticated using (true);

drop policy if exists "Creators can insert collab listings" on public.community_collab_listings;
create policy "Creators can insert collab listings"
  on public.community_collab_listings for insert to authenticated with check (auth.uid() = creator_id);

drop policy if exists "Creators can update own collab listings" on public.community_collab_listings;
create policy "Creators can update own collab listings"
  on public.community_collab_listings for update to authenticated
  using (auth.uid() = creator_id) with check (auth.uid() = creator_id);

-- Collab Requests
drop policy if exists "Collab requests readable by applicant or listing creator" on public.community_collab_requests;
create policy "Collab requests readable by applicant or listing creator"
  on public.community_collab_requests for select to authenticated
  using (
    auth.uid() = applicant_id
    or exists (
      select 1 from public.community_collab_listings l
      where l.id = listing_id and l.creator_id = auth.uid()
    )
  );

drop policy if exists "Applicants can insert collab requests" on public.community_collab_requests;
create policy "Applicants can insert collab requests"
  on public.community_collab_requests for insert to authenticated with check (auth.uid() = applicant_id);

drop policy if exists "Listing creators can update collab request status" on public.community_collab_requests;
create policy "Listing creators can update collab request status"
  on public.community_collab_requests for update to authenticated
  using (
    exists (
      select 1 from public.community_collab_listings l
      where l.id = listing_id and l.creator_id = auth.uid()
    )
  );

-- Mentors
drop policy if exists "Mentors readable by authenticated" on public.community_mentors;
create policy "Mentors readable by authenticated"
  on public.community_mentors for select to authenticated using (true);

drop policy if exists "Users can manage own mentor profile" on public.community_mentors;
create policy "Users can manage own mentor profile"
  on public.community_mentors for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Mentorship Requests
drop policy if exists "Mentorship requests readable by mentor or mentee" on public.community_mentorship_requests;
create policy "Mentorship requests readable by mentor or mentee"
  on public.community_mentorship_requests for select to authenticated
  using (auth.uid() = mentor_id or auth.uid() = mentee_id);

drop policy if exists "Mentees can insert mentorship requests" on public.community_mentorship_requests;
create policy "Mentees can insert mentorship requests"
  on public.community_mentorship_requests for insert to authenticated with check (auth.uid() = mentee_id);

drop policy if exists "Mentors can update mentorship request status" on public.community_mentorship_requests;
create policy "Mentors can update mentorship request status"
  on public.community_mentorship_requests for update to authenticated
  using (auth.uid() = mentor_id) with check (auth.uid() = mentor_id);

-- Events & Submissions
drop policy if exists "Events readable by authenticated" on public.community_events;
create policy "Events readable by authenticated"
  on public.community_events for select to authenticated using (true);

drop policy if exists "Event submissions readable by authenticated" on public.community_event_submissions;
create policy "Event submissions readable by authenticated"
  on public.community_event_submissions for select to authenticated using (true);

drop policy if exists "Users can insert own event submissions" on public.community_event_submissions;
create policy "Users can insert own event submissions"
  on public.community_event_submissions for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own event submissions" on public.community_event_submissions;
create policy "Users can update own event submissions"
  on public.community_event_submissions for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Verified Badges (readable publicly for /u/[username] MemberIdCard3D)
drop policy if exists "Verified badges readable publicly" on public.community_verified_badges;
create policy "Verified badges readable publicly"
  on public.community_verified_badges for select to anon, authenticated using (true);

-- Career Reports (strictly private to owner)
drop policy if exists "Users can view own career reports" on public.community_career_reports;
create policy "Users can view own career reports"
  on public.community_career_reports for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own career reports" on public.community_career_reports;
create policy "Users can insert own career reports"
  on public.community_career_reports for insert to authenticated with check (auth.uid() = user_id);

-- Upvotes
drop policy if exists "Upvotes readable by authenticated" on public.community_upvotes;
create policy "Upvotes readable by authenticated"
  on public.community_upvotes for select to authenticated using (true);

drop policy if exists "Users can insert own upvotes" on public.community_upvotes;
create policy "Users can insert own upvotes"
  on public.community_upvotes for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can delete own upvotes" on public.community_upvotes;
create policy "Users can delete own upvotes"
  on public.community_upvotes for delete to authenticated using (auth.uid() = user_id);
