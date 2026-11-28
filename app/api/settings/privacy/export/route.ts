import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const MAX_ROWS_PER_TABLE = 20_000;

interface TableExportResult<T> {
  rows: T[];
  truncated: boolean;
}

async function exportTable<T>(
  queryPromise: PromiseLike<{ data: T[] | null; error: { code?: string; message?: string } | null }>,
  tableName: string,
  notes: string[]
): Promise<TableExportResult<T>> {
  try {
    const { data, error } = await queryPromise;
    if (error) {
      notes.push(`Skipped ${tableName} (${error.code || 'unavailable'})`);
      return { rows: [], truncated: false };
    }
    const list = Array.isArray(data) ? data : [];
    const truncated = list.length > MAX_ROWS_PER_TABLE;
    return {
      rows: truncated ? list.slice(0, MAX_ROWS_PER_TABLE) : list,
      truncated,
    };
  } catch {
    notes.push(`Skipped ${tableName} (unavailable)`);
    return { rows: [], truncated: false };
  }
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('settingsExport', user.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Export limit reached (3 per hour). Please try again later.' },
      { status: 429 }
    );
  }

  const notes: string[] = [];
  const cap = MAX_ROWS_PER_TABLE + 1;

  const [
    profileRes,
    privacyRes,
    appsRes,
    threadsRes,
    messagesRes,
    artifactsRes,
    memoriesRes,
    promptsRes,
    docsRes,
    bookmarksRes,
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, email, full_name, username, avatar_url, member_number, department, graduation_year, availability_status, social_links, profile_visibility, created_at'
      )
      .eq('id', user.id)
      .maybeSingle(),
    exportTable(
      supabase
        .from('user_privacy_settings')
        .select('save_chat_history, allow_ai_memory, updated_at')
        .eq('user_id', user.id),
      'user_privacy_settings',
      notes
    ),
    exportTable(
      supabase
        .from('user_connected_apps')
        .select('provider, status, provider_account_label, scopes, connected_at')
        .eq('user_id', user.id)
        .order('connected_at', { ascending: false })
        .limit(cap),
      'user_connected_apps',
      notes
    ),
    exportTable(
      supabase
        .from('intelligence_threads')
        .select('id, title, response_mode, default_model, memory_enabled, web_search_enabled, last_intent, is_pinned, created_at, updated_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(cap),
      'intelligence_threads',
      notes
    ),
    exportTable(
      supabase
        .from('intelligence_messages')
        .select('id, thread_id, role, content, model_used, intent_tag, citations, attachments, latency_ms, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(cap),
      'intelligence_messages',
      notes
    ),
    exportTable(
      supabase
        .from('intelligence_artifacts')
        .select('id, thread_id, artifact_type, title, payload, markdown_content, version, created_at, updated_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(cap),
      'intelligence_artifacts',
      notes
    ),
    exportTable(
      supabase
        .from('intelligence_memories')
        .select('id, fact_text, category, is_enabled, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(cap),
      'intelligence_memories',
      notes
    ),
    exportTable(
      supabase
        .from('intelligence_prompt_history')
        .select('id, prompt_text, intent_tag, folder_tag, is_pinned, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(cap),
      'intelligence_prompt_history',
      notes
    ),
    exportTable(
      supabase
        .from('intelligence_documents')
        .select('id, file_name, mime_type, file_size_bytes, page_count, chunk_count, status, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(cap),
      'intelligence_documents',
      notes
    ),
    exportTable(
      supabase
        .from('discovery_bookmarks')
        .select('id, item_slug, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(cap),
      'discovery_bookmarks',
      notes
    ),
  ]);

  const payload = {
    exported_at: new Date().toISOString(),
    profile: profileRes.data ?? null,
    user_privacy_settings: privacyRes.rows[0] ?? {
      save_chat_history: true,
      allow_ai_memory: true,
      updated_at: null,
    },
    connected_apps: appsRes,
    intelligence_threads: threadsRes,
    intelligence_messages: messagesRes,
    intelligence_artifacts: artifactsRes,
    intelligence_memories: memoriesRes,
    intelligence_prompt_history: promptsRes,
    intelligence_documents_metadata: docsRes,
    discovery_bookmarks: bookmarksRes,
    _export_notes: notes,
  };

  const dateStamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="zevra-export-${dateStamp}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
