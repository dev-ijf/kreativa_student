import { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { createHash, pbkdf2Sync } from 'crypto';
import { redis } from './redis';

void createHash; // suppress unused import lint
import { query } from './db';
import {
  authTelegramVars,
  getRequestAccessUrl,
  notifyTelegramEvent,
} from '@/lib/telegram-notify';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW = 15 * 60; // 15 menit dalam detik

async function checkRateLimit(ip: string, email: string): Promise<void> {
  // Keyed by email so shared proxies don't block all users together
  const key = `ratelimit:login:${email}:${ip}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, RATE_LIMIT_WINDOW);
  if (count > RATE_LIMIT_MAX) {
    throw new Error('TooManyAttempts');
  }
}

async function requestIp(): Promise<string> {
  try {
    const { headers } = await import('next/headers');
    const h = await headers();
    const xff = h.get('x-forwarded-for');
    if (xff) return xff.split(',')[0]?.trim() || '';
    return h.get('x-real-ip') || '';
  } catch {
    return '';
  }
}

const isProduction = process.env.NODE_ENV === 'production';

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  useSecureCookies: isProduction,
  cookies: isProduction ? {
    sessionToken: {
      name: '__Secure-next-auth.session-token',
      options: { httpOnly: true, sameSite: 'lax', path: '/', secure: true },
    },
  } : undefined,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email:    { label: 'Email',    type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        const email    = credentials?.email?.trim().toLowerCase() ?? '';
        const password = credentials?.password ?? '';

        if (!EMAIL_RE.test(email) || !password) return null;

        const ip = (req?.headers?.['x-forwarded-for'] as string)?.split(',')[0]?.trim()
          || (req?.headers?.['x-real-ip'] as string)
          || '';

        await checkRateLimit(ip, email);

        const rows = await query<{
          password_hash: string | null;
          full_name: string;
        }>(
          `SELECT u.password_hash, s.full_name
           FROM core_users u
           JOIN core_students s ON s.user_id = u.id
           WHERE u.email = $1 AND s.enrollment_status = 'active'
           LIMIT 1`,
          [email]
        );

        const row = rows[0];
        if (!row || !row.password_hash) return null;

        // Format: pbkdf2$<salt_utf8>$<hash_hex>  — PBKDF2-HMAC-SHA512, 100k iterations
        const parts = row.password_hash.split('$');
        if (parts.length !== 3 || parts[0] !== 'pbkdf2') return null;
        const [, salt, storedHex] = parts;
        const keylen = storedHex.length / 2;
        const derived = pbkdf2Sync(password, salt, 100000, keylen, 'sha512').toString('hex');
        const valid = derived === storedHex;
        if (!valid) return null;

        return { id: email, email, name: row.full_name, image: '' };
      },
    }),
  ],
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  callbacks: {
    async signIn({ user, account }) {
      // CredentialsProvider sudah memverifikasi di authorize(), skip re-check
      if (account?.provider === 'credentials') return true;

      if (!user.email) return false;
      const rows = await query(
        `SELECT s.id FROM core_students s
         JOIN core_users u ON s.user_id = u.id
         WHERE u.email = $1 AND s.enrollment_status = 'active'
         LIMIT 1`,
        [user.email]
      );
      return rows.length > 0;
    },
    async jwt({ token, user }) {
      if (user && user.email) {
        const rows = await query<{
          id: number;
          school_id: number;
          full_name: string;
        }>(
          `SELECT s.id, s.full_name, s.school_id,
                  s.program, s.curriculum
           FROM core_students s
           JOIN core_users u ON s.user_id = u.id
           WHERE u.email = $1 AND s.enrollment_status = 'active'
           LIMIT 1`,
          [user.email]
        );
        if (rows[0]) {
          token.studentId = rows[0].id;
          token.schoolId  = rows[0].school_id;
          token.fullName  = rows[0].full_name;
          token.photoUrl  = user.image || '';
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.studentId = token.studentId as number;
        session.user.schoolId  = token.schoolId as number;
        session.user.fullName  = token.fullName as string;
        session.user.photoUrl  = token.photoUrl as string;
      }
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      const [ip, accessUrl] = await Promise.all([requestIp(), getRequestAccessUrl()]);
      let fullName = user.name || '';
      if (user.email) {
        const rows = await query<{ full_name: string }>(
          `SELECT s.full_name
           FROM core_students s
           JOIN core_users u ON s.user_id = u.id
           WHERE u.email = $1 AND s.enrollment_status = 'active'
           LIMIT 1`,
          [user.email]
        );
        if (rows[0]?.full_name) fullName = rows[0].full_name;
      }
      void notifyTelegramEvent(
        'ON_USER_LOGIN',
        authTelegramVars({
          fullName,
          email: user.email,
          role: 'student',
          ipAddress: ip,
          accessUrl,
        })
      );
    },
    async signOut({ token }) {
      const [ip, accessUrl] = await Promise.all([requestIp(), getRequestAccessUrl()]);
      void notifyTelegramEvent(
        'ON_USER_LOGOUT',
        authTelegramVars({
          fullName: (token?.fullName as string) || (token?.name as string) || '',
          email: (token?.email as string) || '',
          role: 'student',
          ipAddress: ip,
          accessUrl,
        })
      );
    },
  },
  pages: {
    signIn: '/login',
    error:  '/login',
  },
};
