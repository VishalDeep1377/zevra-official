import type { SupabaseClient } from '@supabase/supabase-js';

export interface EffectivePrivacySettings {
  save_chat_history: boolean;
  allow_ai_memory: boolean;
}

/**
 * Reads user_privacy_settings for a user.
 * - Missing row or unmigrated table (42P01 / PostgREST PGRST205): defaults to { true, true }.
 * - Any other transient DB error: fails closed to { false, false } (privacy-safe) and logs server-side.
 */
export async function getPrivacySettings(
  supabase: SupabaseClient,
  userId: string
): Promise<EffectivePrivacySettings> {
  try {
    const { data, error } = await supabase
      .from('user_privacy_settings')
      .select('save_chat_history, allow_ai_memory')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      const code = error.code ?? '';
      if (code === '42P01' || code === 'PGRST205') {
        return { save_chat_history: true, allow_ai_memory: true };
      }
      console.error('[settings/privacy] Failed to read privacy settings:', code, error.message);
      return { save_chat_history: false, allow_ai_memory: false };
    }

    if (!data) {
      return { save_chat_history: true, allow_ai_memory: true };
    }

    return {
      save_chat_history: Boolean(data.save_chat_history),
      allow_ai_memory: Boolean(data.allow_ai_memory),
    };
  } catch (err) {
    console.error(
      '[settings/privacy] Unexpected error reading privacy settings:',
      err instanceof Error ? err.message : String(err)
    );
    return { save_chat_history: false, allow_ai_memory: false };
  }
}
