import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { applySecurityHeaders } from '@/lib/security/headers';

const AUTH_PAGES = new Set(['/login', '/signup', '/forgot-password']);

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const { response: supabaseResponse, user } = await updateSession(request);

  // 1. Protect /dashboard/* routes — redirect unauthenticated users to /login?next=...
  if (pathname.startsWith('/dashboard') && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    loginUrl.searchParams.set('next', `${pathname}${search}`);

    const redirectResponse = NextResponse.redirect(loginUrl);
    copyCookies(supabaseResponse, redirectResponse);
    return applySecurityHeaders(redirectResponse);
  }

  // 2. Redirect already-authenticated users away from /login, /signup, /forgot-password
  if (AUTH_PAGES.has(pathname) && user) {
    const dashUrl = request.nextUrl.clone();
    dashUrl.pathname = '/dashboard';
    dashUrl.search = '';

    const redirectResponse = NextResponse.redirect(dashUrl);
    copyCookies(supabaseResponse, redirectResponse);
    return applySecurityHeaders(redirectResponse);
  }

  return applySecurityHeaders(supabaseResponse);
}

export const config = {
  matcher: [
    /*
     * Exclude Next internals, static media directories (/videos, /images, /brand),
     * /sw.js, /favicon.ico, and static file extensions so media requests never invoke getUser().
     */
    '/((?!_next/static|_next/image|videos/|images/|brand/|favicon\\.ico|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm|woff2)$).*)',
  ],
};
