-- Migration 005: Pillar 01 (01 Intelligence) — Threads, Messages, pgvector RAG, Artifacts, Tasks, Memory & Prompts
-- Strictly user-scoped with RLS; nullable workspace_id for local/default-workspace resilience.

create extension if not exists vector;

-- 1. Intelligence Threads
create table if not exists public.intelligence_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid null references public.workspaces (id) on delete set null,
  title text not null,
  response_mode text not null default 'developer' check (
    response_mode in ('beginner', 'professional', 'academic', 'developer', 'creative')
  ),
  default_model text not null default 'gemini-flash',
  memory_enabled boolean not null default true,
  web_search_enabled boolean not null default false,
  last_intent text,
  is_pinned boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_intel_threads_user_ws_updated
  on public.intelligence_threads (user_id, workspace_id, updated_at desc);

alter table public.intelligence_threads enable row level security;

drop policy if exists "Users can manage own intelligence threads" on public.intelligence_threads;
create policy "Users can manage own intelligence threads"
  on public.intelligence_threads
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Intelligence Messages
create table if not exists public.intelligence_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.intelligence_threads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  model_used text,
  intent_tag text,
  citations jsonb not null default '[]'::jsonb,
  verification_report jsonb,
  artifact_id uuid,
  attachments jsonb not null default '[]'::jsonb,
  latency_ms int,
  created_at timestamptz not null default now()
);

create index if not exists idx_intel_messages_thread_created
  on public.intelligence_messages (thread_id, created_at asc);

alter table public.intelligence_messages enable row level security;

drop policy if exists "Users can manage own intelligence messages" on public.intelligence_messages;
create policy "Users can manage own intelligence messages"
  on public.intelligence_messages
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Intelligence Documents (PDFs & Images metadata)
create table if not exists public.intelligence_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid null references public.workspaces (id) on delete set null,
  file_name text not null,
  mime_type text not null,
  file_size_bytes int not null,
  page_count int not null default 1,
  chunk_count int not null default 0,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  extracted_preview text,
  created_at timestamptz not null default now()
);

create index if not exists idx_intel_docs_user_ws_created
  on public.intelligence_documents (user_id, workspace_id, created_at desc);

alter table public.intelligence_documents enable row level security;

drop policy if exists "Users can manage own intelligence documents" on public.intelligence_documents;
create policy "Users can manage own intelligence documents"
  on public.intelligence_documents
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Intelligence Document Chunks (768-dim Matryoshka pgvector HNSW)
create table if not exists public.intelligence_document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.intelligence_documents (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid null references public.workspaces (id) on delete set null,
  page_number int not null default 1,
  chunk_index int not null default 0,
  content text not null,
  embedding vector(768) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_intel_chunks_doc_idx
  on public.intelligence_document_chunks (document_id, chunk_index asc);

create index if not exists idx_intel_chunks_embedding_hnsw
  on public.intelligence_document_chunks
  using hnsw (embedding vector_cosine_ops);

alter table public.intelligence_document_chunks enable row level security;

drop policy if exists "Users can manage own intelligence chunks" on public.intelligence_document_chunks;
create policy "Users can manage own intelligence chunks"
  on public.intelligence_document_chunks
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Hardened SECURITY INVOKER RPC: enforces c.user_id = auth.uid() and short-circuits empty doc arrays
create or replace function public.match_intelligence_chunks(
  query_embedding vector(768),
  match_count int default 6,
  filter_doc_ids uuid[] default '{}'
)
returns table (
  id uuid,
  document_id uuid,
  file_name text,
  page_number int,
  chunk_index int,
  content text,
  similarity float
)
language plpgsql
security invoker
as $$
begin
  if cardinality(filter_doc_ids) is null or cardinality(filter_doc_ids) = 0 then
    return;
  end if;

  return query
  select
    c.id,
    c.document_id,
    d.file_name,
    c.page_number,
    c.chunk_index,
    c.content,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.intelligence_document_chunks c
  join public.intelligence_documents d on d.id = c.document_id
  where c.user_id = auth.uid()
    and d.user_id = auth.uid()
    and c.document_id = any(filter_doc_ids)
  order by c.embedding <=> query_embedding
  limit greatest(1, least(match_count, 12));
end;
$$;

-- 5. Intelligence Artifacts (Documents, Presentations, Code)
create table if not exists public.intelligence_artifacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid null references public.workspaces (id) on delete set null,
  thread_id uuid references public.intelligence_threads (id) on delete set null,
  artifact_type text not null check (artifact_type in ('document', 'presentation', 'code')),
  title text not null,
  payload jsonb not null default '{}'::jsonb,
  markdown_content text not null default '',
  version int not null default 1,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_intel_artifacts_user_ws_updated
  on public.intelligence_artifacts (user_id, workspace_id, updated_at desc);

alter table public.intelligence_artifacts enable row level security;

drop policy if exists "Users can manage own intelligence artifacts" on public.intelligence_artifacts;
create policy "Users can manage own intelligence artifacts"
  on public.intelligence_artifacts
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Intelligence Task Plans
create table if not exists public.intelligence_task_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid null references public.workspaces (id) on delete set null,
  thread_id uuid references public.intelligence_threads (id) on delete set null,
  goal text not null,
  steps jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('active', 'completed')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_intel_tasks_user_ws_updated
  on public.intelligence_task_plans (user_id, workspace_id, updated_at desc);

alter table public.intelligence_task_plans enable row level security;

drop policy if exists "Users can manage own intelligence task plans" on public.intelligence_task_plans;
create policy "Users can manage own intelligence task plans"
  on public.intelligence_task_plans
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. Intelligence Conversation Memory
create table if not exists public.intelligence_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid null references public.workspaces (id) on delete set null,
  fact_text text not null,
  category text not null default 'general',
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_intel_memories_user_ws_created
  on public.intelligence_memories (user_id, workspace_id, created_at desc);

alter table public.intelligence_memories enable row level security;

drop policy if exists "Users can manage own intelligence memories" on public.intelligence_memories;
create policy "Users can manage own intelligence memories"
  on public.intelligence_memories
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 8. Intelligence Prompt History
create table if not exists public.intelligence_prompt_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid null references public.workspaces (id) on delete set null,
  prompt_text text not null,
  intent_tag text,
  folder_tag text not null default 'general',
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_intel_prompts_user_ws_created
  on public.intelligence_prompt_history (user_id, workspace_id, created_at desc);

alter table public.intelligence_prompt_history enable row level security;

drop policy if exists "Users can manage own intelligence prompt history" on public.intelligence_prompt_history;
create policy "Users can manage own intelligence prompt history"
  on public.intelligence_prompt_history
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
