export const runtime = 'edge';

import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { redis } from '@/lib/redis';
import { scoreItem, type TkaItemRaw } from '@/lib/tka/core';
import { TKA_SESSION_KEY, TKA_SESSION_TTL } from '@/lib/tka/redis-keys';

export async function POST(req: NextRequest) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json() as { sessionId: string; itemId: string; answer: unknown; responseMs?: number };
  const { sessionId, itemId, answer, responseMs } = body;

  if (!sessionId || !itemId) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  }

  const raw = await redis.get<string>(TKA_SESSION_KEY(sessionId));
  if (!raw) return NextResponse.json({ error: 'Session not found or expired' }, { status: 404 });

  const state = typeof raw === 'string' ? JSON.parse(raw) : raw;

  if (state.studentId !== session.user.studentId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Find item in session
  const item = state.items.find((i: { id: string }) => i.id === itemId);
  if (!item) return NextResponse.json({ error: 'Item not found in session' }, { status: 404 });

  // Don't allow re-answering
  if (state.answered[itemId]) {
    return NextResponse.json({ error: 'Already answered' }, { status: 409 });
  }

  // Grade using server-side answer
  const mockItem: TkaItemRaw = {
    id: item.id,
    item_type: item.itemType,
    stem_html: item.stemHtml,
    options_json: item.options.map((o: { key: string; textHtml: string }) => ({ key: o.key, text_html: o.textHtml })),
    answer_json: item._answerJson,
    cognitive_level: item.cognitiveLevel,
    skill_id: item.skillId,
  };

  const { points, isCorrect } = scoreItem(mockItem, answer);

  // Update session state
  if (isCorrect) {
    state.score += points;
    state.streak += 1;
    if (state.streak > state.maxStreak) state.maxStreak = state.streak;
  } else {
    state.streak = 0;
  }

  state.answered[itemId] = { answer, isCorrect, points, responseMs: responseMs ?? null };

  await redis.setex(TKA_SESSION_KEY(sessionId), TKA_SESSION_TTL, JSON.stringify(state));

  // Return immediate feedback + steps
  const steps = Array.isArray(item._stepsJson) ? item._stepsJson : [];

  return NextResponse.json({
    isCorrect,
    points,
    correctAnswer: item._answerJson,
    steps,
    streak: state.streak,
    score: state.score,
  });
}
