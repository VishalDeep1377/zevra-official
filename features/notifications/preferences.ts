import { createAdminClient } from '@/lib/supabase/admin';
import type { NotificationCategory } from './types';

interface PreferenceFlags {
  in_app_enabled: boolean;
  tool_completion_enabled: boolean;
  announcements_enabled: boolean;
}

/**
 * Checks whether an in-app notification should be created for `category`.
 * - Security alerts: fail-open (always true, cannot be turned off).
 * - Optional categories: fail-closed if the preference read fails.
 */
export async function canDeliverInApp(
  userId: string,
  category: NotificationCategory
): Promise<{ allowed: boolean; reason?: string }> {
  if (category === 'security') {
    return { allowed: true };
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('notification_preferences')
      .select('in_app_enabled, tool_completion_enabled, announcements_enabled')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('[notifications/prefs] Failed to read preferences:', error.code, error.message);
      return { allowed: false, reason: 'Preference check failed.' };
    }

    const prefs: PreferenceFlags = data ?? {
      in_app_enabled: true,
      tool_completion_enabled: true,
      announcements_enabled: true,
    };

    if (!prefs.in_app_enabled) {
      return {
        allowed: false,
        reason: 'In-app alerts are turned off in your notification settings.',
      };
    }

    if (category === 'tool_completion' && !prefs.tool_completion_enabled) {
      return {
        allowed: false,
        reason: 'Tool completion alerts are turned off in your notification settings.',
      };
    }

    if (category === 'announcement' && !prefs.announcements_enabled) {
      return {
        allowed: false,
        reason: 'Product announcements are turned off in your notification settings.',
      };
    }

    return { allowed: true };
  } catch (err) {
    console.error(
      '[notifications/prefs] Unexpected error reading preferences:',
      err instanceof Error ? err.message : String(err)
    );
    return { allowed: false, reason: 'Preference check failed.' };
  }
}
