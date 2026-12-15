import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ weekNo: string }> }
) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;
  const { weekNo } = await params;
  const weekNoInt = parseInt(weekNo, 10);
  if (isNaN(weekNoInt)) return NextResponse.json({ error: 'Invalid week' }, { status: 400 });

  // Get enrollment
  const enrRows = await query<{ enrollment_id: number; run_id: number; program_id: number }>(
    `SELECT e.id AS enrollment_id, e.run_id, e.program_id
     FROM tka_enrollments e
     WHERE e.student_id = $1 AND e.status = 'active'
     ORDER BY e.created_at DESC LIMIT 1`,
    [studentId]
  );
  if (enrRows.length === 0) return NextResponse.json({ error: 'Not enrolled' }, { status: 403 });

  const { enrollment_id, run_id, program_id } = enrRows[0];

  // Week base data
  const weekRows = await query<{
    id: number;
    week_no: number;
    title: string;
    goals_json: unknown;
    overview_html: string | null;
    schedule_json: unknown;
    legacy_dates_label: string | null;
  }>(
    `SELECT id, week_no, title, goals_json, overview_html, schedule_json, legacy_dates_label
     FROM tka_weeks
     WHERE program_id = $1 AND week_no = $2`,
    [program_id, weekNoInt]
  );
  if (weekRows.length === 0) return NextResponse.json({ error: 'Week not found' }, { status: 404 });
  const week = weekRows[0];

  // Lessons
  const lessons = await query<{
    id: number;
    sort_order: number;
    title: string;
    body_html: string;
    est_minutes: number | null;
  }>(
    `SELECT id, sort_order, title, body_html, est_minutes
     FROM tka_lessons
     WHERE week_id = $1 AND audience IN ('student','both') AND status = 'published'
     ORDER BY sort_order`,
    [week.id]
  );

  // Worked examples
  const examples = await query<{
    id: number;
    sort_order: number;
    stem_html: string;
    steps_json: unknown;
    final_answer: string;
    cognitive_level: string;
    skill_id: number;
  }>(
    `SELECT id, sort_order, stem_html, steps_json, final_answer, cognitive_level, skill_id
     FROM tka_worked_examples
     WHERE week_id = $1 AND status = 'published'
     ORDER BY sort_order`,
    [week.id]
  );

  // Practice sets with student completion
  const practiceSets = await query<{
    id: number;
    day_no: number;
    name: string;
    target_minutes: number | null;
    total_items: string;
    best_stars: number | null;
    attempts: number | null;
    completed_on: string | null;
  }>(
    `SELECT
       ps.id, ps.day_no, ps.name, ps.target_minutes,
       COUNT(psi.item_id) AS total_items,
       dc.stars AS best_stars,
       dc.attempts,
       dc.completed_on::text
     FROM tka_practice_sets ps
     LEFT JOIN tka_practice_set_items psi ON psi.practice_set_id = ps.id
     LEFT JOIN tka_day_completions dc ON dc.practice_set_id = ps.id AND dc.enrollment_id = $1
     WHERE ps.week_id = $2 AND ps.status = 'published'
     GROUP BY ps.id, ps.day_no, ps.name, ps.target_minutes, dc.stars, dc.attempts, dc.completed_on
     ORDER BY ps.day_no`,
    [enrollment_id, week.id]
  );

  // Try-out schedules for this week
  const tryouts = await query<{
    schedule_id: number;
    form_id: number;
    opens_at: string;
    closes_at: string;
    duration_min: number;
    total_items: number;
    attempt_no: number | null;
    session_status: string | null;
    score_pct: string | null;
    stars: number | null;
  }>(
    `SELECT
       ts.id AS schedule_id, ts.form_id,
       ts.opens_at::text, ts.closes_at::text,
       tb.duration_min, tb.total_items,
       sess.attempt_no, sess.status AS session_status,
       sess.score_pct::text, sess.stars
     FROM tka_tryout_schedules ts
     JOIN tka_tryout_forms tf ON tf.id = ts.form_id
     JOIN tka_tryout_blueprints tb ON tb.id = tf.blueprint_id
     LEFT JOIN tka_weeks tw ON tw.id = tb.week_id
     LEFT JOIN tka_sessions sess ON sess.tryout_schedule_id = ts.id
       AND sess.enrollment_id = $1 AND sess.attempt_no = 1
     WHERE ts.run_id = $2
       AND tw.week_no = $3
     ORDER BY ts.opens_at`,
    [enrollment_id, run_id, weekNoInt]
  );

  return NextResponse.json({
    week: {
      id: week.id,
      weekNo: week.week_no,
      title: week.title,
      goals: Array.isArray(week.goals_json) ? week.goals_json : [],
      overviewHtml: week.overview_html,
      schedule: Array.isArray(week.schedule_json) ? week.schedule_json : [],
      datesLabel: week.legacy_dates_label,
    },
    lessons,
    examples,
    practiceSets: practiceSets.map((ps) => ({
      id: ps.id,
      dayNo: ps.day_no,
      name: ps.name,
      targetMinutes: ps.target_minutes,
      totalItems: Number(ps.total_items),
      bestStars: ps.best_stars,
      attempts: ps.attempts ?? 0,
      completedOn: ps.completed_on,
    })),
    tryouts: tryouts.map((t) => {
      const now = Date.now();
      const opens = new Date(t.opens_at).getTime();
      const closes = new Date(t.closes_at).getTime();
      const status = now < opens ? 'upcoming' : now > closes ? 'closed' : 'open';
      return {
        scheduleId: t.schedule_id,
        formId: t.form_id,
        opensAt: t.opens_at,
        closesAt: t.closes_at,
        durationMin: t.duration_min,
        totalItems: t.total_items,
        status,
        attemptNo: t.attempt_no,
        sessionStatus: t.session_status,
        scorePct: t.score_pct !== null ? parseFloat(t.score_pct) : null,
        stars: t.stars,
      };
    }),
  });
}
