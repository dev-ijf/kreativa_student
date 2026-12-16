export const runtime = 'edge';

import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { redis } from '@/lib/redis';
import { TKA_SESSION_KEY } from '@/lib/tka/redis-keys';
import { saveAnswer } from '@/lib/tka/session-answers';

/** Autosave one diagnostic answer */
export async function PUT(req: NextRequest) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json() as { sessionId: string; itemId: string; answer: unknown };
  const { sessionId, itemId, answer } = body;

  const raw = await redis.get<string>(TKA_SESSION_KEY(sessionId));
  if (!raw) return NextResponse.json({ error: 'Session not found' }, { status: 404 });

  const state = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (state.studentId !== session.user.studentId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!state.items.some((i: { id: string }) => i.id === itemId)) {
    return NextResponse.json({ error: 'Item not found in session' }, { status: 404 });
  }

  await saveAnswer(sessionId, itemId, answer);

  return NextResponse.json({ saved: true });
}
