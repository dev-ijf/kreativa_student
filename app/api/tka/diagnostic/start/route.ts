import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { formatItemForClient, type TkaItemRaw } from '@/lib/tka/core';
import { TKA_SESSION_KEY, TKA_SESSION_TTL } from '@/lib/tka/redis-keys';
import { loadAnswers } from '@/lib/tka/session-answers';
import { randomUUID } from 'crypto';

const DIAGNOSTIC_COUNT = 30;

export async function POST(req: NextRequest) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;

  const enrRows = await query<{ enrollment_id: number; program_id: number; diagnostic_status: string }>(
    `SELECT e.id AS enrollment_id, e.program_id, e.diagnostic_status
     FROM tka_enrollments e
     WHERE e.student_id = $1 AND e.status = 'active'
     ORDER BY e.created_at DESC LIMIT 1`,
    [studentId]
  );
  if (enrRows.length === 0) return NextResponse.json({ error: 'Not enrolled' }, { status: 403 });
  const { enrollment_id, program_id, diagnostic_status } = enrRows[0];

  if (diagnostic_status === 'done') {
    return NextResponse.json({ error: 'Diagnostic already completed' }, { status: 409 });
  }

  // Continue an unfinished test (e.g. after a refresh) instead of starting over
  const openRows = await query<{ id: string }>(
    `SELECT id FROM tka_sessions
     WHERE enrollment_id = $1 AND mode = 'diagnostic' AND status = 'in_progress'
     ORDER BY started_at DESC LIMIT 1`,
    [enrollment_id]
  );
  if (openRows.length > 0) {
    const openId = openRows[0].id;
    const raw = await redis.get<string>(TKA_SESSION_KEY(openId));
    const state = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (state && state.studentId === studentId) {
      return NextResponse.json({
        sessionId: openId,
        items: state.items.map((i: Record<string, unknown>) => {
          const { _answerJson, _stepsJson, ...clientItem } = i;
          void _answerJson; void _stepsJson;
          return clientItem;
        }),
        answers: { ...state.answers, ...(await loadAnswers(openId)) },
        totalItems: state.items.length,
        isResume: true,
      });
    }
  }

  // Get the diagnostic form (form_role='diagnostic')
  const formRows = await query<{ form_id: number }>(
    `SELECT tf.id AS form_id
     FROM tka_tryout_forms tf
     JOIN tka_tryout_blueprints tb ON tb.id = tf.blueprint_id
     WHERE tb.program_id = $1 AND tf.form_role = 'diagnostic'
     ORDER BY tf.id LIMIT 1`,
    [program_id]
  );

  let items: TkaItemRaw[];

  if (formRows.length > 0) {
    // Load from frozen diagnostic form
    items = await query<TkaItemRaw>(
      `SELECT
         i.id, i.item_type, i.stem_html, i.figure_svg, i.figure_url,
         i.options_json, i.answer_json, i.steps_json, i.cognitive_level,
         i.skill_id, i.est_seconds, i.passage_id
       FROM tka_tryout_form_items tfi
       JOIN tka_items i ON i.id = tfi.item_id
       WHERE tfi.form_id = $1 AND i.status = 'approved'
       ORDER BY tfi.sort_order
       LIMIT $2`,
      [formRows[0].form_id, DIAGNOSTIC_COUNT]
    );
  } else {
    // Fallback: sample from practice set items across all weeks of this program
    items = await query<TkaItemRaw>(
      `SELECT DISTINCT ON (i.skill_id)
         i.id, i.item_type, i.stem_html, i.figure_svg, i.figure_url,
         i.options_json, i.answer_json, i.steps_json, i.cognitive_level,
         i.skill_id, i.est_seconds, i.passage_id
       FROM tka_items i
       JOIN tka_practice_set_items psi ON psi.item_id = i.id
       JOIN tka_practice_sets ps ON ps.id = psi.practice_set_id
       JOIN tka_weeks w ON w.id = ps.week_id
       WHERE w.program_id = $1 AND i.status = 'approved'
       ORDER BY i.skill_id, RANDOM()
       LIMIT $2`,
      [program_id, DIAGNOSTIC_COUNT]
    );
    // If still empty (maybe week_id FK differs), load any items from the program's weeks
    if (items.length === 0) {
      items = await query<TkaItemRaw>(
        `SELECT
           i.id, i.item_type, i.stem_html, i.figure_svg, i.figure_url,
           i.options_json, i.answer_json, i.steps_json, i.cognitive_level,
           i.skill_id, i.est_seconds, i.passage_id
         FROM tka_items i
         JOIN tka_practice_set_items psi ON psi.item_id = i.id
         WHERE i.status = 'approved'
         ORDER BY RANDOM()
         LIMIT $1`,
        [DIAGNOSTIC_COUNT]
      );
    }
  }

  if (items.length === 0) {
    return NextResponse.json({ error: 'No diagnostic items found' }, { status: 400 });
  }

  const sessionId = randomUUID();
  const formId = formRows[0]?.form_id ?? null;

  await query(
    `INSERT INTO tka_sessions
       (id, enrollment_id, student_id, program_id, mode, feedback_mode,
        tryout_form_id, total_items, is_official)
     VALUES ($1, $2, $3, $4, 'diagnostic', 'deferred', $5, $6, true)`,
    [sessionId, enrollment_id, studentId, program_id, formId, items.length]
  );

  const sessionState = {
    sessionId,
    enrollmentId: enrollment_id,
    studentId,
    programId: program_id,
    mode: 'diagnostic',
    items: items.map((item) => ({
      ...formatItemForClient(item),
      _answerJson: item.answer_json,
      _stepsJson: item.steps_json,
    })),
    answers: {} as Record<string, unknown>,
    startedAt: Date.now(),
  };

  await redis.setex(TKA_SESSION_KEY(sessionId), TKA_SESSION_TTL, JSON.stringify(sessionState));

  return NextResponse.json({
    sessionId,
    items: items.map(formatItemForClient),
    answers: {},
    totalItems: items.length,
  });
}
