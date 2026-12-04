import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import {
  buildRateLimitHeaders,
  checkRateLimit,
  getClientIp,
} from '@/lib/ratelimit';

const VALID_INTERESTS = [
  'Artificial intelligence',
  'Software development',
  'Research',
  'Not sure yet',
] as const;

const joinSchema = z.object({
  name: z.string().trim().min(1, 'Please fill out all required fields.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Please fill out all required fields.')
    .email('Please enter a valid email address.'),
  registerNumber: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, 'Please fill out all required fields.'),
  phone: z
    .string()
    .trim()
    .min(1, 'Please enter your phone number.')
    .refine(
      (val) => {
        if (!/^\+?[0-9\s-]+$/.test(val)) return false;
        const digits = val.replace(/\D/g, '');
        return digits.length >= 10 && digits.length <= 15;
      },
      { message: 'Please enter a valid phone number (10–15 digits).' }
    ),
  programme: z.string().trim().min(1, 'Please fill out all required fields.'),
  interest: z.enum(VALID_INTERESTS, {
    error: 'Please choose a valid area of interest.',
  }),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit('apiJoin', ip);
  const rlHeaders = buildRateLimitHeaders(rl);

  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a few minutes and try again.' },
      { status: 429, headers: rlHeaders }
    );
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: 'Server database configuration is missing.' },
      { status: 500, headers: rlHeaders }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid request payload.' },
      { status: 400, headers: rlHeaders }
    );
  }

  const parsed = joinSchema.safeParse({
    name: typeof body.name === 'string' ? body.name : '',
    email: typeof body.email === 'string' ? body.email : '',
    registerNumber: typeof body.registerNumber === 'string' ? body.registerNumber : '',
    phone: typeof body.phone === 'string' ? body.phone : '',
    programme: typeof body.programme === 'string' ? body.programme : '',
    interest: typeof body.interest === 'string' ? body.interest : '',
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message || 'Please fill out all required fields.' },
      { status: 400, headers: rlHeaders }
    );
  }

  const { name, email, registerNumber, phone, programme, interest } = parsed.data;

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabase.from('member_applications').insert({
    name,
    email,
    register_number: registerNumber,
    phone,
    programme,
    interest,
  });

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json(
        { error: 'An application with this email or register number already exists.' },
        { status: 409, headers: rlHeaders }
      );
    }
    console.error('[/api/join] Supabase insert error:', error.message);
    return NextResponse.json(
      { error: 'Unable to save your application right now. Please try again.' },
      { status: 500, headers: rlHeaders }
    );
  }

  return NextResponse.json(
    { ok: true, message: 'Application received.' },
    { status: 201, headers: rlHeaders }
  );
}
