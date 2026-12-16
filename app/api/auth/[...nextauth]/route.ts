import NextAuth from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextRequest } from 'next/server';

// Multi-tenant: detect the actual host from the request so NextAuth uses
// the correct base URL for CSRF validation and cookie scoping, regardless
// of which custom domain is being accessed.
function handler(req: NextRequest) {
  const forwarded = req.headers.get('x-forwarded-host');
  const host      = forwarded ? forwarded.split(',')[0].trim() : req.headers.get('host');
  const proto     = req.headers.get('x-forwarded-proto')?.split(',')[0].trim() ?? 'https';

  if (host) {
    // Safe per-request override — serverless functions are single-tenant per invocation
    process.env.NEXTAUTH_URL = `${proto}://${host}`;
  }

  return NextAuth(authOptions)(req);
}

export { handler as GET, handler as POST };
