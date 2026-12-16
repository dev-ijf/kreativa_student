export const runtime = 'edge';

import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { redis } from '@/lib/redis';
import { TKA_SESSION_KEY } from '@/lib/tka/redis-keys';
import { saveAnswer } from '@/lib/tka/session-answers';

/** Autosave one answer change */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ scheduleId: string }> }
) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { scheduleId: sessionId } = await params;
  const body = await req.json() as { itemId: string; answer: unknown };

  const raw = await redis.get<string>(TKA_SESSION_KEY(sessionId));
  if (!raw) return NextResponse.json({ error: 'Session not found' }, { status: 404 });

  const state = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (state.studentId !== session.user.studentId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!state.items.some((i: { id: string }) => i.id === body.itemId)) {
    return NextResponse.json({ error: 'Item not found in session' }, { status: 404 });
  }

  await saveAnswer(sessionId, body.itemId, body.answer);

  return NextResponse.json({ saved: true });
}
