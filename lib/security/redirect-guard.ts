/**
 * Strictly sanitizes redirect targets (`?next=...`) to prevent Open Redirect attacks.
 * Only relative paths starting with a single `/` (not `//` or `/\`) are permitted.
 */
export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = '/dashboard'
): string {
  if (!nextPath || typeof nextPath !== 'string') {
    return fallback;
  }

  const trimmed = nextPath.trim();
  if (!trimmed.startsWith('/')) {
    return fallback;
  }

  // Block protocol-relative URLs (`//evil.com`) and backslash tricks (`/\evil.com`)
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }

  // Block control characters or embedded schemes
  if (/[\r\n\t\0]/.test(trimmed)) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, 'https://zevra.internal');
    if (parsed.origin !== 'https://zevra.internal') {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
