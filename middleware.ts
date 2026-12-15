import { withAuth } from 'next-auth/middleware';

export default withAuth({
  pages: {
    signIn: '/login',
  },
});

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (auth API routes)
     * - api/portal-theme (public theme endpoint)
     * - login (login page)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     * - sounds (public sound files)
     */
    '/((?!api/auth|api/portal-theme|login|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|sounds).*)',
  ],
};
