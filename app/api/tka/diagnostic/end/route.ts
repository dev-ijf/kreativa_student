import { NextRequest, NextResponse, after } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { isAnswered, scoreItem, type TkaItemRaw } from '@/lib/tka/core';
import { TKA_ANSWERS_KEY, TKA_SESSION_KEY } from '@/lib/tka/redis-keys';
import { loadAnswers } from '@/lib/tka/session-answers';

/** Result of a test that was already graded, for a retry after the first response got lost. */
async function gradedResult(sessionId: string, studentId: number) {
  const rows = await query<{
    score_pct: string | null;
    correct_items: number;
    total_items: number;
    weakest_group_ids: number[];
  }>(
    `SELECT s.score_pct::text, s.correct_items, s.total_items, r.weakest_group_ids
     FROM tka_sessions s
     JOIN tka_diagnostic_results r ON r.session_id = s.id
     WHERE s.id = $1 AND s.student_id = $2 AND s.mode = 'diagnostic' AND s.status = 'submitted'`,
    [sessionId, studentId]
  );
  if (rows.length === 0) return null;
  return {
    scorePct: parseFloat(rows[0].score_pct ?? '0'),
    correctItems: rows[0].correct_items,
    totalItems: rows[0].total_items,
    weakestGroups: await groupNames(rows[0].weakest_group_ids),
  };
}

async function groupNames(ids: number[]): Promise<{ id: number; name: string }[]> {
  if (ids.length === 0) return [];
  return query<{ id: number; name: string }>(
    `SELECT id, name FROM tka_skill_groups WHERE id = ANY($1::int[])`,
    [ids]
  );
}

export async function POST(req: NextRequest) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;

  const body = await req.json() as { sessionId: string; answers?: Record<string, unknown> };
  const { sessionId } = body;

  const raw = await redis.get<string>(TKA_SESSION_KEY(sessionId));
  if (!raw) {
    const graded = await gradedResult(sessionId, studentId);
    if (graded) return NextResponse.json(graded);
    return NextResponse.json({ error: 'Session expired' }, { status: 404 });
  }

  const state = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (state.studentId !== studentId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // The student's screen has the final say: it also holds answers whose autosave failed or is still on its way
  const answers: Record<string, unknown> = {
    ...state.answers,
    ...(await loadAnswers(sessionId)),
    ...(body.answers ?? {}),
  };

  // Grade all items
  type ItemState = {
    id: string;
    itemType: TkaItemRaw['item_type'];
    skillId: number;
    _answerJson: unknown;
    options: { key: string; textHtml: string }[];
    cognitiveLevel: string;
  };

  const results = (state.items as ItemState[]).map((item) => {
    const mockItem: TkaItemRaw = {
      id: item.id,
      item_type: item.itemType,
      stem_html: '',
      options_json: item.options.map((o) => ({ key: o.key, text_html: o.textHtml })),
      answer_json: item._answerJson,
      cognitive_level: item.cognitiveLevel,
      skill_id: item.skillId,
    };
    const studentAnswer = answers[item.id] ?? null;
    const { isCorrect } = scoreItem(mockItem, studentAnswer);
    return { itemId: item.id, skillId: item.skillId, isCorrect };
  });

  const totalItems = results.length;
  const correctItems = results.filter((r) => r.isCorrect).length;
  const scorePct = totalItems > 0 ? (correctItems / totalItems) * 100 : 0;

  // Compute per-skill-group accuracy to find weakest 3
  const skillGroupMap: Record<number, { correct: number; total: number }> = {};
  const skillIdToGroupId: Record<number, number> = {};

  // Get skill → group mapping
  const skillIds = [...new Set(results.map((r) => r.skillId))];
  if (skillIds.length > 0) {
    const skillRows = await query<{ id: number; skill_group_id: number }>(
      `SELECT id, skill_group_id FROM tka_skills WHERE id = ANY($1::int[])`,
      [skillIds]
    );
    for (const s of skillRows) {
      skillIdToGroupId[s.id] = s.skill_group_id;
    }
  }

  for (const r of results) {
    const gid = skillIdToGroupId[r.skillId];
    if (!gid) continue;
    if (!skillGroupMap[gid]) skillGroupMap[gid] = { correct: 0, total: 0 };
    skillGroupMap[gid].total++;
    if (r.isCorrect) skillGroupMap[gid].correct++;
  }

  const weakestGroupIds = Object.entries(skillGroupMap)
    .sort(([, a], [, b]) => (a.correct / a.total) - (b.correct / b.total))
    .slice(0, 3)
    .map(([gid]) => parseInt(gid, 10));

  // Update DB
  await query(
    `UPDATE tka_sessions
     SET status = 'submitted', submitted_at = now(),
         answered_items = $1, correct_items = $2, score_pct = $3
     WHERE id = $4`,
    [results.filter((r) => isAnswered(answers[r.itemId])).length, correctItems, scorePct.toFixed(2), sessionId]
  );

  // Insert responses
  if (results.length > 0) {
    const values = results
      .map((_, i) => `($${i * 6 + 1}, $${i * 6 + 2}, $${i * 6 + 3}, $${i * 6 + 4}::jsonb, $${i * 6 + 5}, $${i * 6 + 6}, now())`)
      .join(', ');
    const flatParams = results.flatMap((r, idx) => [
      sessionId,
      r.itemId,
      idx,
      JSON.stringify(answers[r.itemId] ?? null),
      r.isCorrect,
      1,
    ]);
    await query(
      `INSERT INTO tka_responses (session_id, item_id, sort_order, answer_json, is_correct, max_points, answered_at)
       VALUES ${values}
       ON CONFLICT (session_id, item_id) DO NOTHING`,
      flatParams
    );
  }

  // Upsert diagnostic_results and update enrollment
  await query(
    `INSERT INTO tka_diagnostic_results
       (enrollment_id, session_id, taken_at, score_pct, weakest_group_ids)
     VALUES ($1, $2, now(), $3, $4)
     ON CONFLICT (enrollment_id)
     DO UPDATE SET
       session_id = EXCLUDED.session_id,
       taken_at = EXCLUDED.taken_at,
       score_pct = EXCLUDED.score_pct,
       weakest_group_ids = EXCLUDED.weakest_group_ids`,
    [state.enrollmentId, sessionId, scorePct.toFixed(2), weakestGroupIds]
  );

  await query(
    `UPDATE tka_enrollments
     SET diagnostic_status = 'done', weakest_group_ids = $1
     WHERE id = $2`,
    [weakestGroupIds, state.enrollmentId]
  );

  after(async () => {
    await redis.del(TKA_SESSION_KEY(sessionId), TKA_ANSWERS_KEY(sessionId));
  });

  return NextResponse.json({
    scorePct: parseFloat(scorePct.toFixed(2)),
    correctItems,
    totalItems,
    weakestGroups: await groupNames(weakestGroupIds),
  });
}
