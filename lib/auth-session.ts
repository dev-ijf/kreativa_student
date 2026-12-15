import type { NextRequest } from 'next/server';
import type { Session } from 'next-auth';
import { decode, getToken, type JWT } from 'next-auth/jwt';

const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;

export function parseBearerToken(authorization: string | null | undefined): string | null {
  if (!authorization) return null;
  const raw = authorization.startsWith('Bearer ')
    ? authorization.slice(7)
    : authorization;
  const token = raw.trim();
  return token.length > 0 ? token : null;
}

export async function decodeStudentAccessToken(
  authorizationOrJwt: string | null | undefined
): Promise<JWT | null> {
  const token = parseBearerToken(authorizationOrJwt);
  const secret = process.env.NEXTAUTH_SECRET;
  if (!token || !secret) return null;

  try {
    const payload = await decode({ token, secret });
    if (payload?.studentId == null) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionFromStudentJwt(token: JWT): Session {
  const expMs =
    typeof token.exp === 'number' && Number.isFinite(token.exp)
      ? token.exp * 1000
      : Date.now() + SESSION_MAX_AGE_SEC * 1000;
  const fullName =
    (typeof token.fullName === 'string' && token.fullName) ||
    (typeof token.name === 'string' ? token.name : '');
  const photoUrl = typeof token.photoUrl === 'string' ? token.photoUrl : '';

  return {
    expires: new Date(expMs).toISOString(),
    user: {
      email: typeof token.email === 'string' ? token.email : '',
      name: fullName,
      image: photoUrl,
      studentId: Number(token.studentId),
      schoolId: Number(token.schoolId ?? 0),
      fullName,
      photoUrl,
    },
  };
}

/**
 * Web: cookie NextAuth. React Native / Postman: `Authorization: Bearer <accessToken>`.
 * Bearer menang jika ada dan valid.
 */
export async function getAppSession(req: NextRequest): Promise<Session | null> {
  const fromBearer = await decodeStudentAccessToken(req.headers.get('authorization'));
  if (fromBearer?.studentId != null) return sessionFromStudentJwt(fromBearer);

  const cookie = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (cookie?.studentId == null) return null;
  return sessionFromStudentJwt(cookie);
}
