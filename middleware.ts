import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { withAuth, type NextRequestWithAuth } from 'next-auth/middleware';

const requireLogin = withAuth({
  pages: {
    signIn: '/login',
  },
});

export default async function middleware(req: NextRequest, event: NextFetchEvent) {
  if (req.nextUrl.pathname !== '/login') {
    return requireLogin(req as NextRequestWithAuth, event);
  }

  // Already signed in (e.g. in another tab): skip the login form. This has to live here because
  // withAuth never runs on its own signIn page, and getToken reads the same cookie withAuth does,
  // so the two cannot disagree and loop. Errors stay visible on the login page.
  if (!req.nextUrl.searchParams.has('error')) {
    const token = await getToken({ req });
    if (token?.studentId != null) {
      return NextResponse.redirect(new URL('/tka/dashboard', req.url));
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/login',
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (auth API routes)
     * - api/portal-theme (public theme endpoint)
     * - login (login page and its assets; /login itself is matched above)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     * - sounds (public sound files)
     * - brand/ (public fallback logos, also needed on the login page)
     */
    '/((?!api/auth|api/portal-theme|login|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|sounds|brand/).*)',
  ],
};
