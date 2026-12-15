import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { formatItemForClient, type TkaItemRaw } from '@/lib/tka/core';
import { TKA_SESSION_KEY, TKA_SESSION_TTL } from '@/lib/tka/redis-keys';
import { randomUUID } from 'crypto';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ scheduleId: string }> }
) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;
  const { scheduleId } = await params;
  const scheduleIdInt = parseInt(scheduleId, 10);

  // Get enrollment
  const enrRows = await query<{ enrollment_id: number; run_id: number; program_id: number }>(
    `SELECT e.id AS enrollment_id, e.run_id, e.program_id
     FROM tka_enrollments e
     WHERE e.student_id = $1 AND e.status = 'active'
     ORDER BY e.created_at DESC LIMIT 1`,
    [studentId]
  );
  if (enrRows.length === 0) return NextResponse.json({ error: 'Not enrolled' }, { status: 403 });
  const { enrollment_id, program_id } = enrRows[0];

  // Get schedule
  const schedRows = await query<{
    schedule_id: number;
    form_id: number;
    opens_at: string;
    closes_at: string;
    duration_min: number;
    total_items: number;
    week_id: number | null;
    retakes_allowed: number;
  }>(
    `SELECT ts.id AS schedule_id, ts.form_id, ts.opens_at::text, ts.closes_at::text,
            tb.duration_min, tb.total_items, tb.week_id, ts.retakes_allowed
     FROM tka_tryout_schedules ts
     JOIN tka_tryout_forms tf ON tf.id = ts.form_id
     JOIN tka_tryout_blueprints tb ON tb.id = tf.blueprint_id
     WHERE ts.id = $1`,
    [scheduleIdInt]
  );
  if (schedRows.length === 0) return NextResponse.json({ error: 'Schedule not found' }, { status: 404 });

  const sched = schedRows[0];
  const now = Date.now();
  const opens = new Date(sched.opens_at).getTime();
  const closes = new Date(sched.closes_at).getTime();
  if (now < opens) return NextResponse.json({ error: 'Tryout not open yet' }, { status: 403 });
  if (now > closes) return NextResponse.json({ error: 'Tryout already closed' }, { status: 403 });

  // Check existing in-progress session
  const existingRows = await query<{ id: string; attempt_no: number }>(
    `SELECT id, attempt_no FROM tka_sessions
     WHERE enrollment_id = $1 AND tryout_schedule_id = $2 AND status = 'in_progress'
     ORDER BY attempt_no DESC LIMIT 1`,
    [enrollment_id, scheduleIdInt]
  );

  // Resume existing session
  if (existingRows.length > 0) {
    const existing = existingRows[0];
    const redisState = await redis.get<string>(TKA_SESSION_KEY(existing.id));
    if (redisState) {
      const state = typeof redisState === 'string' ? JSON.parse(redisState) : redisState;
      return NextResponse.json({
        sessionId: existing.id,
        items: state.items.map((i: { _answerJson?: unknown; _stepsJson?: unknown } & Record<string, unknown>) => {
          const { _answerJson, _stepsJson, ...clientItem } = i;
          void _answerJson; void _stepsJson;
          return clientItem;
        }),
        answers: state.answers,
        durationMin: sched.duration_min,
        totalItems: sched.total_items,
        isResume: true,
        deadline: state.deadline,
      });
    }
  }

  // Check attempt count vs retakes_allowed
  const attemptRows = await query<{ cnt: string }>(
    `SELECT COUNT(*) AS cnt FROM tka_sessions
     WHERE enrollment_id = $1 AND tryout_schedule_id = $2`,
    [enrollment_id, scheduleIdInt]
  );
  const attemptCount = Number(attemptRows[0]?.cnt ?? 0);
  if (attemptCount > sched.retakes_allowed) {
    return NextResponse.json({ error: 'No retakes remaining' }, { status: 403 });
  }

  const isOfficial = attemptCount === 0;
  const attemptNo = attemptCount + 1;

  // Load items from form
  const items = await query<TkaItemRaw>(
    `SELECT
       i.id, i.item_type, i.stem_html, i.figure_svg, i.figure_url,
       i.options_json, i.answer_json, i.steps_json, i.cognitive_level,
       i.skill_id, i.est_seconds, i.passage_id
     FROM tka_tryout_form_items tfi
     JOIN tka_items i ON i.id = tfi.item_id
     WHERE tfi.form_id = $1 AND i.status = 'approved'
     ORDER BY tfi.sort_order`,
    [sched.form_id]
  );

  if (items.length === 0) return NextResponse.json({ error: 'No items in form' }, { status: 400 });

  // Create session in DB
  const sessionId = randomUUID();
  const deadlineAt = new Date(Math.min(closes, now + sched.duration_min * 60 * 1000));

  await query(
    `INSERT INTO tka_sessions
       (id, enrollment_id, student_id, program_id, mode, feedback_mode,
        tryout_form_id, tryout_schedule_id, week_id, attempt_no, is_official,
        total_items, deadline_at)
     VALUES ($1, $2, $3, $4, 'tryout', 'deferred', $5, $6, $7, $8, $9, $10, $11)`,
    [
      sessionId, enrollment_id, studentId, program_id,
      sched.form_id, scheduleIdInt, sched.week_id,
      attemptNo, isOfficial, items.length, deadlineAt.toISOString(),
    ]
  );

  // Store in Redis (with _answerJson for server-side grading, NOT sent to client)
  const sessionState = {
    sessionId,
    enrollmentId: enrollment_id,
    studentId,
    programId: program_id,
    scheduleId: scheduleIdInt,
    formId: sched.form_id,
    mode: 'tryout',
    items: items.map((item) => ({
      ...formatItemForClient(item),
      _answerJson: item.answer_json,
      _stepsJson: item.steps_json,
    })),
    answers: {} as Record<string, unknown>, // autosaved answers
    deadline: deadlineAt.toISOString(),
    startedAt: Date.now(),
  };

  await redis.setex(TKA_SESSION_KEY(sessionId), TKA_SESSION_TTL, JSON.stringify(sessionState));

  return NextResponse.json({
    sessionId,
    items: items.map(formatItemForClient),
    answers: {},
    durationMin: sched.duration_min,
    totalItems: items.length,
    isResume: false,
    deadline: deadlineAt.toISOString(),
  });
}
