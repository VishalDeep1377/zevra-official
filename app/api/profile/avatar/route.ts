import { NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_FALLBACK_DATA_URL_BYTES = 150 * 1024; // 150 KB cap if Storage bucket unavailable

export async function POST(request: Request) {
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

  const formData = await request.formData().catch(() => null);
  const file = formData?.get('avatar');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Missing avatar image.' }, { status: 400 });
  }

  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    return NextResponse.json(
      { error: 'Supported formats: PNG, JPEG, or WEBP.' },
      { status: 400 }
    );
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return NextResponse.json(
      { error: 'Avatar exceeds 2 MB maximum size.' },
      { status: 400 }
    );
  }

  const bytes = await file.arrayBuffer();
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `${user.id}/avatar.${ext}`;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const storageClient =
    url && serviceKey
      ? createAdminClient(url, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : supabase;

  let finalAvatarUrl: string | null = null;

  const { error: uploadErr } = await storageClient.storage
    .from('avatars')
    .upload(filePath, Buffer.from(bytes), {
      contentType: file.type,
      upsert: true,
    });

  if (!uploadErr) {
    const { data: pub } = storageClient.storage.from('avatars').getPublicUrl(filePath);
    finalAvatarUrl = `${pub.publicUrl}?t=${Date.now()}`;
  } else {
    // Fallback strictly capped at 150 KB when avatars bucket isn't provisioned yet
    if (file.size > MAX_FALLBACK_DATA_URL_BYTES) {
      return NextResponse.json(
        {
          error:
            'Supabase "avatars" storage bucket is not provisioned yet. Use an image under 150 KB for local fallback, or create a public "avatars" bucket in Supabase Storage.',
        },
        { status: 400 }
      );
    }
    const base64 = Buffer.from(bytes).toString('base64');
    finalAvatarUrl = `data:${file.type};base64,${base64}`;
  }

  const { error: updateErr } = await supabase
    .from('profiles')
    .update({ avatar_url: finalAvatarUrl })
    .eq('id', user.id);

  if (updateErr) {
    return NextResponse.json({ error: 'Unable to update avatar URL.' }, { status: 500 });
  }

  return NextResponse.json({ avatarUrl: finalAvatarUrl });
}
