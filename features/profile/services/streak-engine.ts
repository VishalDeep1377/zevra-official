import { createClient as createAdminClient, type SupabaseClient } from '@supabase/supabase-js';
import { PILLARS, type PillarKey } from '@/lib/pillars/registry';
import { createClient } from '@/lib/supabase/server';
import type {
  HeatmapCell,
  MonthLabel,
  PillarBreakdownItem,
  StreakStats,
} from '../types';

const DEFAULT_TZ = 'Asia/Kolkata';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatDateInTimeZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: DEFAULT_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }
}

function addDaysYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getDayOfWeekYmd(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
}

function getIntensityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

export function buildStreakStatsFromEvents(
  events: Array<{ createdAt: string; pillarKey: PillarKey }>,
  timeZone = DEFAULT_TZ
): StreakStats {
  const todayYmd = formatDateInTimeZone(new Date(), timeZone);
  const todayDow = getDayOfWeekYmd(todayYmd);

  // End on Saturday of current week; span 53 week columns (371 days)
  const endYmd = addDaysYmd(todayYmd, 6 - todayDow);
  const startYmd = addDaysYmd(endYmd, -(53 * 7 - 1));

  const dayMap = new Map<string, { count: number; pillars: Set<PillarKey> }>();
  const pillarTotals = new Map<PillarKey, number>();

  for (const ev of events) {
    const dayYmd = formatDateInTimeZone(new Date(ev.createdAt), timeZone);
    if (dayYmd < startYmd || dayYmd > todayYmd) continue;

    let bucket = dayMap.get(dayYmd);
    if (!bucket) {
      bucket = { count: 0, pillars: new Set<PillarKey>() };
      dayMap.set(dayYmd, bucket);
    }
    bucket.count += 1;
    bucket.pillars.add(ev.pillarKey);

    pillarTotals.set(ev.pillarKey, (pillarTotals.get(ev.pillarKey) ?? 0) + 1);
  }

  const weeks: HeatmapCell[][] = [];
  const monthLabels: MonthLabel[] = [];
  let prevMonth = -1;
  let totalContributions = 0;
  let activeDays = 0;
  let longestStreak = 0;
  let runningStreak = 0;

  for (let w = 0; w < 53; w++) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const ymd = addDaysYmd(startYmd, w * 7 + d);
      const isFuture = ymd > todayYmd;
      const bucket = !isFuture ? dayMap.get(ymd) : undefined;
      const count = bucket?.count ?? 0;

      if (d === 0) {
        const monthIdx = Number(ymd.slice(5, 7)) - 1;
        if (monthIdx !== prevMonth) {
          // Avoid label overlap if first week starts near end of month
          if (w === 0 || monthLabels.length === 0 || w - monthLabels[monthLabels.length - 1].weekIndex >= 3) {
            monthLabels.push({ label: MONTH_NAMES[monthIdx], weekIndex: w });
          }
          prevMonth = monthIdx;
        }
      }

      if (!isFuture) {
        totalContributions += count;
        if (count > 0) {
          activeDays += 1;
          runningStreak += 1;
          if (runningStreak > longestStreak) longestStreak = runningStreak;
        } else {
          runningStreak = 0;
        }
      }

      col.push({
        date: ymd,
        count,
        level: getIntensityLevel(count),
        pillars: bucket ? Array.from(bucket.pillars) : [],
      });
    }
    weeks.push(col);
  }

  // GitHub-accurate current streak: counts backward from today (or yesterday if today is 0)
  const yesterdayYmd = addDaysYmd(todayYmd, -1);
  let cursorYmd = (dayMap.get(todayYmd)?.count ?? 0) > 0 ? todayYmd : yesterdayYmd;
  let currentStreak = 0;

  while (cursorYmd >= startYmd) {
    const count = dayMap.get(cursorYmd)?.count ?? 0;
    if (count > 0) {
      currentStreak += 1;
      cursorYmd = addDaysYmd(cursorYmd, -1);
    } else {
      break;
    }
  }

  const maxPillarCount = Math.max(1, ...Array.from(pillarTotals.values()));
  const pillarBreakdown: PillarBreakdownItem[] = PILLARS.map((p) => {
    const count = pillarTotals.get(p.key) ?? 0;
    return {
      key: p.key,
      number: p.number,
      name: p.name,
      count,
      percent: count === 0 ? 0 : Math.max(8, Math.round((count / maxPillarCount) * 100)),
    };
  });

  return {
    currentStreak,
    longestStreak,
    totalContributions,
    activeDays,
    weeks,
    monthLabels,
    pillarBreakdown,
  };
}

function getAdminOrNull(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createAdminClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function aggregateUserStreak(
  userId: string,
  options: { useAdmin?: boolean; timeZone?: string } = {}
): Promise<StreakStats> {
  const client = options.useAdmin ? getAdminOrNull() ?? (await createClient()) : await createClient();
  const sinceIso = new Date(Date.now() - 375 * 24 * 60 * 60 * 1000).toISOString();
  const events: Array<{ createdAt: string; pillarKey: PillarKey }> = [];

  try {
    const { data } = await client
      .from('pillar_activity_logs')
      .select('pillar_key, created_at')
      .eq('user_id', userId)
      .gte('created_at', sinceIso)
      .limit(4000);
    for (const row of data ?? []) {
      events.push({
        createdAt: String(row.created_at),
        pillarKey: row.pillar_key as PillarKey,
      });
    }
  } catch {
    // Non-fatal
  }

  try {
    const { data } = await client
      .from('intelligence_messages')
      .select('created_at')
      .eq('user_id', userId)
      .eq('role', 'user')
      .gte('created_at', sinceIso)
      .limit(2000);
    for (const row of data ?? []) {
      events.push({
        createdAt: String(row.created_at),
        pillarKey: 'intelligence',
      });
    }
  } catch {
    // Non-fatal
  }

  try {
    const { data } = await client
      .from('discovery_agent_runs')
      .select('created_at')
      .eq('user_id', userId)
      .gte('created_at', sinceIso)
      .limit(1000);
    for (const row of data ?? []) {
      events.push({
        createdAt: String(row.created_at),
        pillarKey: 'discovery',
      });
    }
  } catch {
    // Non-fatal
  }

  return buildStreakStatsFromEvents(events, options.timeZone || DEFAULT_TZ);
}

export async function ensureDailyProfileCheckIn(
  userId: string,
  workspaceId: string | null | undefined,
  timeZone = DEFAULT_TZ
): Promise<void> {
  if (!workspaceId || workspaceId === 'default-workspace') return;
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRe.test(workspaceId)) return;

  try {
    const supabase = await createClient();
    const todayYmd = formatDateInTimeZone(new Date(), timeZone);
    const { data: recent } = await supabase
      .from('pillar_activity_logs')
      .select('created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5);

    const hasToday = (recent ?? []).some(
      (r) => formatDateInTimeZone(new Date(String(r.created_at)), timeZone) === todayYmd
    );
    if (!hasToday) {
      await supabase.from('pillar_activity_logs').insert({
        user_id: userId,
        workspace_id: workspaceId,
        pillar_key: 'community',
        action: 'daily_builder_checkin',
        metadata: { day: todayYmd },
      });
    }
  } catch {
    // Non-fatal
  }
}
