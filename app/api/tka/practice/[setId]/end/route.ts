import { NextRequest, NextResponse, after } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { computeStars } from '@/lib/tka/core';
import { updateMasteryBatch } from '@/lib/tka/mastery';
import { awardSessionXP } from '@/lib/tka/xp';
import { TKA_SESSION_KEY, TKA_LB_KEY } from '@/lib/tka/redis-keys';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ setId: string }> }
) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;
  const { setId } = await params;

  const body = await req.json() as { sessionId: string };
  const { sessionId } = body;
  if (!sessionId) return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 });

  const raw = await redis.get<string>(TKA_SESSION_KEY(sessionId));
  if (!raw) return NextResponse.json({ error: 'Session expired' }, { status: 404 });

  const state = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (state.studentId !== studentId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const totalItems = state.items.length;
  const answeredCount = Object.keys(state.answered).length;
  const correctItems = Object.values(state.answered as Record<string, { isCorrect: boolean; points: number }>)
    .filter((a) => a.isCorrect).length;
  const totalPoints = Object.values(state.answered as Record<string, { points: number }>)
    .reduce((s, a) => s + a.points, 0);
  const scorePct = totalItems > 0 ? (totalPoints / totalItems) * 100 : 0;
  const stars = computeStars(scorePct);
  const durationSec = Math.round((Date.now() - state.startedAt) / 1000);

  // Flush to DB
  await query(
    `UPDATE tka_sessions
     SET status = 'submitted', submitted_at = now(),
         answered_items = $1, correct_items = $2,
         points = $3, max_points = $4,
         score_pct = $5, stars = $6, duration_sec = $7
     WHERE id = $8`,
    [answeredCount, correctItems, totalPoints, totalItems, scorePct.toFixed(2), stars, durationSec, sessionId]
  );

  // Insert responses
  const responseRows = state.items.map((item: { id: string; skillId: number }, idx: number) => {
    const ans = state.answered[item.id] as { answer: unknown; isCorrect: boolean; points: number; responseMs?: number } | undefined;
    return {
      session_id: sessionId,
      item_id: item.id,
      sort_order: idx,
      answer_json: ans ? JSON.stringify(ans.answer) : null,
      is_correct: ans?.isCorrect ?? null,
      points: ans ? ans.points : null,
      max_points: 1,
      response_ms: ans?.responseMs ?? null,
      answered_at: ans ? 'now()' : null,
    };
  });

  if (responseRows.length > 0) {
    const values = responseRows
      .map(
        (_: unknown, i: number) =>
          `($${i * 9 + 1}, $${i * 9 + 2}, $${i * 9 + 3}, $${i * 9 + 4}::jsonb, $${i * 9 + 5}, $${i * 9 + 6}, $${i * 9 + 7}, $${i * 9 + 8}, now())`
      )
      .join(', ');
    const flatParams = responseRows.flatMap((r: { session_id: string; item_id: string; sort_order: number; answer_json: string | null; is_correct: boolean | null; points: number | null; max_points: number; response_ms: number | null }) => [
      r.session_id,
      r.item_id,
      r.sort_order,
      r.answer_json,
      r.is_correct,
      r.points,
      r.max_points,
      r.response_ms,
    ]);
    await query(
      `INSERT INTO tka_responses
         (session_id, item_id, sort_order, answer_json, is_correct, points, max_points, response_ms, answered_at)
       VALUES ${values}
       ON CONFLICT (session_id, item_id) DO NOTHING`,
      flatParams
    );
  }

  // Upsert tka_day_completions
  await query(
    `INSERT INTO tka_day_completions
       (enrollment_id, practice_set_id, first_session_id, first_score, best_score, stars, completed_on, attempts)
     VALUES ($1, $2, $3, $4, $4, $5, CURRENT_DATE, 1)
     ON CONFLICT (enrollment_id, practice_set_id)
     DO UPDATE SET
       best_score = GREATEST(tka_day_completions.best_score, EXCLUDED.best_score),
       stars = GREATEST(tka_day_completions.stars, EXCLUDED.stars),
       attempts = tka_day_completions.attempts + 1`,
    [state.enrollmentId, parseInt(setId, 10), sessionId, Math.round(scorePct), stars]
  );

  // Post-response async tasks
  after(async () => {
    try {
      // Mastery update
      const skillIds = state.items.map((i: { skillId: number }) => i.skillId);
      await updateMasteryBatch(state.enrollmentId, studentId, skillIds);

      // XP
      const correctIds = state.items
        .filter((i: { id: string }) => (state.answered[i.id] as { isCorrect?: boolean } | undefined)?.isCorrect)
        .map((i: { id: string }) => i.id);
      const xpEarned = await awardSessionXP(state.enrollmentId, studentId, sessionId, 'practice', correctIds);

      // Update leaderboard in Redis
      const enrRows = await query<{ run_id: number }>(
        `SELECT run_id FROM tka_enrollments WHERE id = $1`,
        [state.enrollmentId]
      );
      if (enrRows.length > 0) {
        await redis.zincrby(TKA_LB_KEY(enrRows[0].run_id), xpEarned, String(state.enrollmentId));
      }

      // Delete session from Redis
      await redis.del(TKA_SESSION_KEY(sessionId));
    } catch (e) {
      console.error('[tka/practice/end] after() error:', e);
    }
  });

  return NextResponse.json({ stars, scorePct: parseFloat(scorePct.toFixed(2)), correctItems, totalItems });
}
