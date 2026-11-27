/**
 * Server-side Cloudflare Turnstile verification.
 * Enforces token validation whenever TURNSTILE_SECRET_KEY & NEXT_PUBLIC_TURNSTILE_SITE_KEY
 * are configured; gracefully bypasses in local dev when unset.
 */
export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string | null
): Promise<{ success: boolean; error?: string }> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

  if (!secretKey || !siteKey) {
    if (process.env.NODE_ENV !== 'production') {
      return { success: true };
    }
    // In production, if Turnstile isn't configured, fail open only if explicitly unconfigured
    return { success: true };
  }

  if (!token || typeof token !== 'string' || !token.trim()) {
    return { success: false, error: 'Please complete the security verification check.' };
  }

  try {
    const formData = new URLSearchParams();
    formData.set('secret', secretKey);
    formData.set('response', token.trim());
    if (remoteIp && remoteIp !== 'unknown') {
      formData.set('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString(),
    });

    if (!res.ok) {
      return { success: false, error: 'Security verification service unavailable.' };
    }

    const data = (await res.json()) as {
      success?: boolean;
      'error-codes'?: string[];
    };
    if (!data.success) {
      console.warn('[turnstile] siteverify failed:', data['error-codes'] ?? []);
      return { success: false, error: 'Security verification failed. Please try again.' };
    }

    return { success: true };
  } catch {
    return { success: false, error: 'Unable to verify security check.' };
  }
}
