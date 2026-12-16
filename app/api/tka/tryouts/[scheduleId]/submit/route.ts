import { NextRequest, NextResponse, after } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { scoreItem, computeStars, type TkaItemRaw } from '@/lib/tka/core';
import { updateMasteryBatch } from '@/lib/tka/mastery';
import { awardSessionXP } from '@/lib/tka/xp';
import { TKA_SESSION_KEY, TKA_LB_KEY } from '@/lib/tka/redis-keys';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ scheduleId: string }> }
) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;
  const { scheduleId: sessionId } = await params;

  const raw = await redis.get<string>(TKA_SESSION_KEY(sessionId));
  if (!raw) return NextResponse.json({ error: 'Session expired' }, { status: 404 });

  const state = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (state.studentId !== studentId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // Grade all answers server-side
  const results: { itemId: string; isCorrect: boolean; points: number; skillId: number }[] = [];

  for (const item of state.items as (Record<string, unknown> & { id: string; itemType: string; skillId: number; _answerJson: unknown; options: { key: string; textHtml: string }[] })[]) {
    const mockItem: TkaItemRaw = {
      id: item.id,
      item_type: item.itemType as TkaItemRaw['item_type'],
      stem_html: '',
      options_json: item.options.map((o) => ({ key: o.key, text_html: o.textHtml })),
      answer_json: item._answerJson,
      cognitive_level: String(item.cognitiveLevel ?? ''),
      skill_id: item.skillId,
    };
    const studentAnswer = (state.answers as Record<string, unknown>)[item.id] ?? null;
    const { points, isCorrect } = scoreItem(mockItem, studentAnswer);
    results.push({ itemId: item.id, isCorrect, points, skillId: item.skillId });
  }

  const totalItems = results.length;
  const correctItems = results.filter((r) => r.isCorrect).length;
  const totalPoints = results.reduce((s, r) => s + r.points, 0);
  const scorePct = totalItems > 0 ? (totalPoints / totalItems) * 100 : 0;
  const stars = computeStars(scorePct);
  const durationSec = Math.round((Date.now() - (state.startedAt as number)) / 1000);

  // Update session in DB
  await query(
    `UPDATE tka_sessions
     SET status = 'submitted', submitted_at = now(),
         answered_items = $1, correct_items = $2,
         points = $3, max_points = $4,
         score_pct = $5, stars = $6, duration_sec = $7
     WHERE id = $8`,
    [
      Object.keys(state.answers as Record<string, unknown>).length,
      correctItems, totalPoints, totalItems,
      scorePct.toFixed(2), stars, durationSec, sessionId,
    ]
  );

  // Insert responses
  if (results.length > 0) {
    const values = results
      .map((_, i) => `($${i * 7 + 1}, $${i * 7 + 2}, $${i * 7 + 3}, $${i * 7 + 4}::jsonb, $${i * 7 + 5}, $${i * 7 + 6}, $${i * 7 + 7}, now())`)
      .join(', ');
    const flatParams = results.flatMap((r, idx) => [
      sessionId,
      r.itemId,
      idx,
      JSON.stringify((state.answers as Record<string, unknown>)[r.itemId] ?? null),
      r.isCorrect,
      r.points,
      1,
    ]);
    await query(
      `INSERT INTO tka_responses
         (session_id, item_id, sort_order, answer_json, is_correct, points, max_points, answered_at)
       VALUES ${values}
       ON CONFLICT (session_id, item_id) DO NOTHING`,
      flatParams
    );
  }

  after(async () => {
    try {
      const skillIds = results.map((r) => r.skillId);
      await updateMasteryBatch(state.enrollmentId as number, studentId, skillIds);

      const correctIds = results.filter((r) => r.isCorrect).map((r) => r.itemId);
      const xpEarned = await awardSessionXP(state.enrollmentId as number, studentId, sessionId, 'tryout', correctIds);

      const enrRows = await query<{ run_id: number }>(
        `SELECT run_id FROM tka_enrollments WHERE id = $1`,
        [state.enrollmentId]
      );
      if (enrRows.length > 0 && xpEarned > 0) {
        await redis.zincrby(TKA_LB_KEY(enrRows[0].run_id), xpEarned, String(state.enrollmentId));
      }

      await redis.del(TKA_SESSION_KEY(sessionId));
    } catch (e) {
      console.error('[tka/tryout/submit] after() error:', e);
    }
  });

  // No answer key in response
  return NextResponse.json({
    stars,
    scorePct: parseFloat(scorePct.toFixed(2)),
    correctItems,
    totalItems,
    sessionId,
  });
}
