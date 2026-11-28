import { createClient as createAdminClient } from '@supabase/supabase-js';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import type {
  IntelligenceArtifact,
  IntelligenceDocument,
  IntelligenceMemory,
  IntelligenceMessage,
  IntelligencePromptHistoryItem,
  IntelligenceTaskPlan,
  IntelligenceThread,
} from '../types';

export function normalizeWorkspaceUuid(workspaceId: string | null | undefined): string | null {
  if (!workspaceId || workspaceId === 'default-workspace') return null;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(workspaceId) ? workspaceId : null;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
  const fullName =
    meta.full_name || meta.name || user.email?.split('@')[0] || 'ZEVRA Member';
  const baseSlug = fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'member';
  const username = `${baseSlug}-${user.id.slice(0, 6)}`;

  const profilePayload = {
    id: user.id,
    email: user.email || `${user.id}@users.zevra.local`,
    full_name: fullName,
    username,
    avatar_url: meta.avatar_url || meta.picture || null,
  };

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const client =
      url && serviceKey
        ? createAdminClient(url, serviceKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : await createClient();

    const { data: existing } = await client
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (existing?.id) return;

    await client.from('profiles').insert(profilePayload);
  } catch {
    // Non-fatal
  }
}

export async function logIntelligenceActivityNonFatal(params: {
  userId: string;
  workspaceId: string | null | undefined;
  action: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const safeWs = normalizeWorkspaceUuid(params.workspaceId);
  if (!safeWs) return;
  try {
    const supabase = await createClient();
    await supabase.from('pillar_activity_logs').insert({
      user_id: params.userId,
      workspace_id: safeWs,
      pillar_key: 'intelligence',
      action: params.action,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Non-fatal in local dev or if workspace_id is missing
  }
}

export async function loadIntelligenceBootstrap(userId: string): Promise<{
  threads: IntelligenceThread[];
  documents: IntelligenceDocument[];
  memories: IntelligenceMemory[];
  prompts: IntelligencePromptHistoryItem[];
  artifacts: IntelligenceArtifact[];
  taskPlans: IntelligenceTaskPlan[];
}> {
  try {
    const supabase = await createClient();
    const [threadsRes, docsRes, memRes, promptsRes, artifactsRes, tasksRes] = await Promise.all([
      supabase
        .from('intelligence_threads')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(20),
      supabase
        .from('intelligence_documents')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('intelligence_memories')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('intelligence_prompt_history')
        .select('*')
        .eq('user_id', userId)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('intelligence_artifacts')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(10),
      supabase
        .from('intelligence_task_plans')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(10),
    ]);

    return {
      threads: (threadsRes.data ?? []) as IntelligenceThread[],
      documents: (docsRes.data ?? []) as IntelligenceDocument[],
      memories: (memRes.data ?? []) as IntelligenceMemory[],
      prompts: (promptsRes.data ?? []) as IntelligencePromptHistoryItem[],
      artifacts: (artifactsRes.data ?? []) as IntelligenceArtifact[],
      taskPlans: (tasksRes.data ?? []) as IntelligenceTaskPlan[],
    };
  } catch {
    return {
      threads: [],
      documents: [],
      memories: [],
      prompts: [],
      artifacts: [],
      taskPlans: [],
    };
  }
}

export async function loadThreadMessages(
  userId: string,
  threadId: string
): Promise<IntelligenceMessage[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('intelligence_messages')
      .select('*')
      .eq('thread_id', threadId)
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(100);

    if (error || !data) return [];
    return data as IntelligenceMessage[];
  } catch {
    return [];
  }
}
