import { NextResponse } from 'next/server';
import { PreferencesPatchSchema } from '@/features/notifications/schemas';
import type { NotificationPreferencesState } from '@/features/notifications/types';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const DEFAULT_PREFS: NotificationPreferencesState = {
  in_app_enabled: true,
  tool_completion_enabled: true,
  announcements_enabled: true,
  security_enabled: true,
  emailConfigured: false,
};

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('notificationsRead', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const { data, error } = await supabase
    .from('notification_preferences')
    .select('in_app_enabled, tool_completion_enabled, announcements_enabled, security_enabled')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    console.error('[notifications/preferences] GET failed:', error.code, error.message);
    return NextResponse.json({ error: 'Unable to load notification preferences.' }, { status: 500 });
  }

  const preferences: NotificationPreferencesState = data
    ? {
        in_app_enabled: data.in_app_enabled,
        tool_completion_enabled: data.tool_completion_enabled,
        announcements_enabled: data.announcements_enabled,
        security_enabled: true,
        emailConfigured: false,
      }
    : DEFAULT_PREFS;

  return NextResponse.json({ preferences });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PreferencesPatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid preference update payload.' }, { status: 400 });
  }

  const rl = await checkRateLimit('notificationsPrefs', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const updateFields: {
    in_app_enabled?: boolean;
    tool_completion_enabled?: boolean;
    announcements_enabled?: boolean;
  } = {};

  if (parsed.data.in_app_enabled !== undefined) {
    updateFields.in_app_enabled = parsed.data.in_app_enabled;
  }
  if (parsed.data.tool_completion_enabled !== undefined) {
    updateFields.tool_completion_enabled = parsed.data.tool_completion_enabled;
  }
  if (parsed.data.announcements_enabled !== undefined) {
    updateFields.announcements_enabled = parsed.data.announcements_enabled;
  }

  const { data: existing, error: selErr } = await supabase
    .from('notification_preferences')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (selErr) {
    console.error('[notifications/preferences] Select failed:', selErr.code, selErr.message);
    return NextResponse.json({ error: 'Unable to update preferences.' }, { status: 500 });
  }

  if (existing) {
    const { data: updated, error: updErr } = await supabase
      .from('notification_preferences')
      .update(updateFields)
      .eq('user_id', user.id)
      .select('in_app_enabled, tool_completion_enabled, announcements_enabled, security_enabled')
      .single();

    if (updErr || !updated) {
      console.error('[notifications/preferences] Update failed:', updErr?.code, updErr?.message);
      return NextResponse.json({ error: 'Unable to update preferences.' }, { status: 500 });
    }

    return NextResponse.json({
      preferences: {
        in_app_enabled: updated.in_app_enabled,
        tool_completion_enabled: updated.tool_completion_enabled,
        announcements_enabled: updated.announcements_enabled,
        security_enabled: true,
        emailConfigured: false,
      } satisfies NotificationPreferencesState,
    });
  }

  const insertRow = {
    user_id: user.id,
    in_app_enabled: updateFields.in_app_enabled ?? true,
    tool_completion_enabled: updateFields.tool_completion_enabled ?? true,
    announcements_enabled: updateFields.announcements_enabled ?? true,
    security_enabled: true,
  };

  const { data: inserted, error: insErr } = await supabase
    .from('notification_preferences')
    .insert(insertRow)
    .select('in_app_enabled, tool_completion_enabled, announcements_enabled, security_enabled')
    .single();

  if (insErr?.code === '23505') {
    const { data: retried, error: retryErr } = await supabase
      .from('notification_preferences')
      .update(updateFields)
      .eq('user_id', user.id)
      .select('in_app_enabled, tool_completion_enabled, announcements_enabled, security_enabled')
      .single();

    if (retryErr || !retried) {
      console.error('[notifications/preferences] Retry update failed:', retryErr?.code, retryErr?.message);
      return NextResponse.json({ error: 'Unable to update preferences.' }, { status: 500 });
    }

    return NextResponse.json({
      preferences: {
        in_app_enabled: retried.in_app_enabled,
        tool_completion_enabled: retried.tool_completion_enabled,
        announcements_enabled: retried.announcements_enabled,
        security_enabled: true,
        emailConfigured: false,
      } satisfies NotificationPreferencesState,
    });
  }

  if (insErr || !inserted) {
    console.error('[notifications/preferences] Insert failed:', insErr?.code, insErr?.message);
    return NextResponse.json({ error: 'Unable to update preferences.' }, { status: 500 });
  }

  return NextResponse.json({
    preferences: {
      in_app_enabled: inserted.in_app_enabled,
      tool_completion_enabled: inserted.tool_completion_enabled,
      announcements_enabled: inserted.announcements_enabled,
      security_enabled: true,
      emailConfigured: false,
    } satisfies NotificationPreferencesState,
  });
}
