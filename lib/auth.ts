import { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import { query } from './db';
import {
  authTelegramVars,
  getRequestAccessUrl,
  notifyTelegramEvent,
} from '@/lib/telegram-notify';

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

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  callbacks: {
    async signIn({ user }) {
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
          token.studentId  = rows[0].id;
          token.schoolId   = rows[0].school_id;
          token.fullName   = rows[0].full_name;
          token.photoUrl   = user.image || '';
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
