import NextAuth from 'next-auth';
import { authOptions } from '@/lib/auth';
import type { NextRequest } from 'next/server';

// Multi-tenant: inject the real host into NEXTAUTH_URL before NextAuth
// processes each request so CSRF validation and cookie scoping use the
// correct domain (talentajuara.sch.id, kreativaglobal.sch.id, etc.)
function buildHandler(req: NextRequest) {
  const host  = req.headers.get('x-forwarded-host')?.split(',')[0].trim()
             ?? req.headers.get('host')
             ?? 'localhost';
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0].trim() ?? 'https';
  process.env.NEXTAUTH_URL = `${proto}://${host}`;
  return NextAuth(authOptions);
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ nextauth: string[] }> }) {
  return buildHandler(req)(req, ctx);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ nextauth: string[] }> }) {
  return buildHandler(req)(req, ctx);
}
