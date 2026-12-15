import { NextRequest, NextResponse } from 'next/server';
import { encode } from 'next-auth/jwt';
import { query } from '@/lib/db';
import {
  accessUrlFromRequestHeaders,
  authTelegramVars,
  notifyTelegramEvent,
} from '@/lib/telegram-notify';

const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;

function allowedGoogleAudiences(): string[] {
  const extra = (process.env.GOOGLE_MOBILE_CLIENT_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return [
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_ANDROID_CLIENT_ID,
    process.env.GOOGLE_IOS_CLIENT_ID,
    ...extra,
  ]
    .map((s) => s?.trim())
    .filter((s): s is string => Boolean(s));
}

type GoogleIdentity = { email: string; name: string | null; picture: string };

async function identityFromIdToken(idToken: string): Promise<GoogleIdentity | null> {
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  if (!res.ok) return null;
  const data = (await res.json()) as {
    email?: string;
    email_verified?: string | boolean;
    name?: string;
    picture?: string;
    aud?: string;
  };
  const email = data.email?.trim().toLowerCase();
  if (!email) return null;
  const verified = data.email_verified === true || data.email_verified === 'true';
  if (!verified) return null;
  const allowed = allowedGoogleAudiences();
  if (allowed.length > 0 && data.aud && !allowed.includes(data.aud)) return null;
  return { email, name: data.name?.trim() || null, picture: data.picture?.trim() || '' };
}

async function identityFromAccessToken(accessToken: string): Promise<GoogleIdentity | null> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  const email = data.email?.trim().toLowerCase();
  if (!email) return null;
  if (data.email_verified === false) return null;
  return { email, name: data.name?.trim() || null, picture: data.picture?.trim() || '' };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      idToken?: unknown;
      accessToken?: unknown;
    };
    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
    const accessToken = typeof body.accessToken === 'string' ? body.accessToken.trim() : '';
    if (!idToken && !accessToken) {
      return NextResponse.json(
        { error: 'idToken or accessToken is required', code: 'INVALID_INPUT' },
        { status: 400 }
      );
    }

    const identity = idToken
      ? await identityFromIdToken(idToken)
      : await identityFromAccessToken(accessToken);
    if (!identity) {
      return NextResponse.json(
        { error: 'Invalid Google token', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }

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
      [identity.email]
    );
    const student = rows[0];
    if (!student) {
      return NextResponse.json(
        { error: 'Account not registered', code: 'ACCOUNT_NOT_REGISTERED' },
        { status: 403 }
      );
    }

    const secret = process.env.NEXTAUTH_SECRET;
    if (!secret) {
      return NextResponse.json(
        { error: 'Server misconfigured', code: 'INTERNAL_ERROR' },
        { status: 500 }
      );
    }

    const photoUrl = identity.picture;
    const accessJwt = await encode({
      token: {
        email: student.email,
        name: student.full_name,
        sub: String(student.id),
        studentId: student.id,
        schoolId: student.school_id,
        fullName: student.full_name,
        photoUrl,
      },
      secret,
      maxAge: SESSION_MAX_AGE_SEC,
    });

    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      '';
    void notifyTelegramEvent(
      'ON_USER_LOGIN',
      authTelegramVars({
        fullName: `${student.full_name} (Mobile)`,
        email: student.email,
        role: 'student',
        ipAddress: ip,
        accessUrl: accessUrlFromRequestHeaders(req.headers),
      })
    );

    return NextResponse.json({
      tokenType: 'Bearer',
      accessToken: accessJwt,
      expiresIn: SESSION_MAX_AGE_SEC,
      user: {
        studentId: Number(student.id),
        schoolId: Number(student.school_id),
        email: student.email,
        fullName: student.full_name,
        photoUrl,
      },
    });
  } catch (err) {
    console.error('[auth/mobile/google] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
