import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getBuilderProfile } from '@/features/profile/services/profile-repository';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

const RESERVED_USERNAMES = new Set([
  'admin',
  'api',
  'auth',
  'dashboard',
  'login',
  'signup',
  'profile',
  'settings',
  'zevra',
  'support',
  'club',
]);

const optionalHttpsUrl = z
  .string()
  .trim()
  .max(240)
  .refine((val) => val === '' || /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(val), {
    message: 'Links must start with https://',
  })
  .optional()
  .or(z.literal(''));

const UpdateProfileSchema = z.object({
  full_name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(60),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/, {
      message: 'Username must be 3–30 chars (lowercase letters, numbers, hyphens).',
    })
    .refine((val) => !RESERVED_USERNAMES.has(val), {
      message: 'That username is reserved.',
    }),
  department: z.string().trim().max(90).optional().nullable(),
  graduation_year: z
    .number()
    .int()
    .min(2020)
    .max(2035)
    .optional()
    .nullable(),
  availability_status: z.enum([
    'open_hackathon',
    'building',
    'open_internships',
    'mentoring',
    'unavailable',
  ]),
  profile_visibility: z.enum(['public', 'club_only', 'private']),
  social_links: z
    .object({
      github: optionalHttpsUrl,
      linkedin: optionalHttpsUrl,
      x: optionalHttpsUrl,
      website: optionalHttpsUrl,
    })
    .default({}),
});

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const profile = await getBuilderProfile(user);
  return NextResponse.json({ profile });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('dashboardApi', user.id);
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const parsed = UpdateProfileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid profile fields.' },
      { status: 400 }
    );
  }

  const cleanLinks: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed.data.social_links)) {
    if (v && v.trim()) cleanLinks[k] = v.trim();
  }

  // Check username uniqueness
  const { data: conflict } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', parsed.data.username)
    .neq('id', user.id)
    .maybeSingle();

  if (conflict?.id) {
    return NextResponse.json(
      { error: 'That @username is already taken.' },
      { status: 409 }
    );
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.full_name,
      username: parsed.data.username,
      department: parsed.data.department || null,
      graduation_year: parsed.data.graduation_year ?? null,
      availability_status: parsed.data.availability_status,
      profile_visibility: parsed.data.profile_visibility,
      social_links: cleanLinks,
    })
    .eq('id', user.id);

  if (error) {
    if (error.message.includes('column')) {
      return NextResponse.json(
        { error: 'Run 008_member_profile_core.sql in Supabase SQL Editor to save new fields.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const updated = await getBuilderProfile(user);
  return NextResponse.json({ profile: updated });
}
