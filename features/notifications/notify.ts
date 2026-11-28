import { createAdminClient } from '@/lib/supabase/admin';
import { deliver } from './channels';
import { canDeliverInApp } from './preferences';
import {
  NOTIFICATION_REGISTRY,
  sanitizeText,
  type NotificationData,
} from './registry';
import { isValidInternalLinkPath } from './schemas';
import type { NotificationEventType, NotificationRecord } from './types';

export interface NotifyParams {
  userId: string;
  type: NotificationEventType;
  data?: NotificationData;
  dedupeKey?: string;
}

export interface NotifyResult {
  delivered: boolean;
  deduplicated?: boolean;
  reason?: string;
  notification?: NotificationRecord;
}

interface NotificationInsertClient {
  insertNotification: (row: {
    user_id: string;
    category: string;
    type: string;
    title: string;
    body: string;
    link_path: string | null;
    severity: string;
    metadata: Record<string, string | number | boolean | null>;
    dedupe_key: string | null;
  }) => Promise<{ data: NotificationRecord | null; error: { code?: string; message?: string } | null }>;
}

function getDefaultInsertClient(): NotificationInsertClient {
  const admin = createAdminClient();
  return {
    async insertNotification(row) {
      const { data, error } = await admin
        .from('notifications')
        .insert(row)
        .select(
          'id, user_id, category, type, title, body, link_path, severity, metadata, dedupe_key, read_at, archived_at, created_at'
        )
        .single();
      return {
        data: (data as NotificationRecord | null) ?? null,
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
  };
}

/**
 * Server-only notification emitter. Never throws to callers.
 */
export async function notify(
  params: NotifyParams,
  options?: {
    skipPreferenceCheck?: boolean;
    insertClient?: NotificationInsertClient;
  }
): Promise<NotifyResult> {
  try {
    const def = NOTIFICATION_REGISTRY[params.type];
    if (!def) {
      return { delivered: false, reason: 'Unknown notification type.' };
    }

    if (!options?.skipPreferenceCheck) {
      const prefCheck = await canDeliverInApp(params.userId, def.category);
      if (!prefCheck.allowed) {
        return { delivered: false, reason: prefCheck.reason };
      }
    }

    const built = def.build(params.data ?? {});
    const safeLinkPath =
      built.linkPath && isValidInternalLinkPath(built.linkPath) ? built.linkPath : null;
    const safeDedupe = params.dedupeKey ? sanitizeText(params.dedupeKey, 160) : null;

    const client = options?.insertClient ?? getDefaultInsertClient();
    const { data: inserted, error } = await client.insertNotification({
      user_id: params.userId,
      category: def.category,
      type: params.type,
      title: built.title,
      body: built.body,
      link_path: safeLinkPath,
      severity: def.severity,
      metadata: built.metadata,
      dedupe_key: safeDedupe,
    });

    if (error) {
      if (error.code === '23505') {
        return { delivered: true, deduplicated: true };
      }
      console.error('[notifications/notify] Insert failed:', error.code, error.message);
      return { delivered: false, reason: 'Failed to persist notification.' };
    }

    if (inserted) {
      await deliver('in_app', inserted);
    }

    return { delivered: true, notification: inserted ?? undefined };
  } catch (err) {
    console.error(
      '[notifications/notify] Non-fatal emitter error:',
      err instanceof Error ? err.message : String(err)
    );
    return { delivered: false, reason: 'Notification emitter failed.' };
  }
}
