import { NextRequest, NextResponse } from 'next/server';
import { encode } from 'next-auth/jwt';
import { query } from '@/lib/db';
import { verifyLoginAsToken } from '@/lib/login-as-verify';
import {
  accessUrlFromRequestHeaders,
  authTelegramVars,
  notifyTelegramEvent,
} from '@/lib/telegram-notify';

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token');
  if (!token) {
    return NextResponse.redirect(new URL('/login?error=ImpersonationFailed', req.url));
  }

  try {
    const claims = await verifyLoginAsToken(token, 'kal');

    const rows = await query<{
      id: number;
      school_id: number;
      full_name: string;
      email: string;
    }>(
      `SELECT s.id, s.full_name, s.school_id, u.email
       FROM core_students s
       JOIN core_users u ON s.user_id = u.id
       WHERE LOWER(TRIM(u.email)) = $1
         AND s.enrollment_status = 'active'
       LIMIT 1`,
      [claims.email]
    );
    const student = rows[0];
    if (!student) {
      return NextResponse.redirect(new URL('/login?error=ImpersonationFailed', req.url));
    }

    const maxAge = 30 * 24 * 60 * 60;
    const sessionToken = await encode({
      token: {
        email: student.email,
        name: student.full_name,
        sub: String(student.id),
        studentId: student.id,
        schoolId: student.school_id,
        fullName: student.full_name,
        photoUrl: '',
      },
      secret: process.env.NEXTAUTH_SECRET!,
      maxAge,
    });

    const res = NextResponse.redirect(new URL('/', req.url));
    const secure = req.nextUrl.protocol === 'https:';
    const cookieName = secure
      ? '__Secure-next-auth.session-token'
      : 'next-auth.session-token';
    res.cookies.set(cookieName, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure,
      maxAge,
    });
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      '';
    void notifyTelegramEvent(
      'ON_USER_LOGIN',
      authTelegramVars({
        fullName: `${student.full_name} (Login-As)`,
        email: student.email,
        role: 'student',
        ipAddress: ip,
        accessUrl: accessUrlFromRequestHeaders(req.headers),
      })
    );
    return res;
  } catch (err) {
    console.error('[impersonate/kal]', err);
    return NextResponse.redirect(new URL('/login?error=ImpersonationFailed', req.url));
  }
}
