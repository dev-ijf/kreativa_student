import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;

  const rows = await query<{
    session_id: string;
    schedule_id: number | null;
    form_id: number | null;
    blueprint_name: string;
    attempt_no: number;
    is_official: boolean;
    status: string;
    started_at: string;
    submitted_at: string | null;
    total_items: number;
    correct_items: number | null;
    score_pct: string | null;
    stars: number | null;
    duration_sec: number | null;
  }>(
    `SELECT
       s.id AS session_id,
       s.tryout_schedule_id AS schedule_id,
       s.tryout_form_id AS form_id,
       CASE WHEN s.tryout_schedule_id IS NULL AND sj.name_id IS NOT NULL
            THEN sj.name_id || ' · ' || COALESCE(tb.name, tf.form_code, 'Tryout')
            ELSE COALESCE(tb.name, tf.form_code, 'Tryout') END AS blueprint_name,
       s.attempt_no,
       s.is_official,
       s.status,
       s.started_at::text,
       s.submitted_at::text,
       s.total_items,
       s.correct_items,
       s.score_pct::text,
       s.stars,
       s.duration_sec
     FROM tka_sessions s
     LEFT JOIN tka_tryout_forms tf ON tf.id = s.tryout_form_id
     LEFT JOIN tka_tryout_blueprints tb ON tb.id = tf.blueprint_id
     LEFT JOIN tka_programs tp ON tp.id = tb.program_id
     LEFT JOIN tka_subjects sj ON sj.id = tp.subject_id
     WHERE s.student_id = $1 AND s.mode = 'tryout'
     ORDER BY s.started_at DESC
     LIMIT 50`,
    [studentId]
  );

  return NextResponse.json({
    sessions: rows.map((r) => ({
      sessionId:     r.session_id,
      scheduleId:    r.schedule_id,
      formId:        r.form_id,
      blueprintName: r.blueprint_name,
      attemptNo:     r.attempt_no,
      isOfficial:    r.is_official,
      status:        r.status,
      startedAt:     r.started_at,
      submittedAt:   r.submitted_at,
      totalItems:    r.total_items,
      correctItems:  r.correct_items,
      scorePct:      r.score_pct !== null ? parseFloat(r.score_pct) : null,
      stars:         r.stars,
      durationSec:   r.duration_sec,
    })),
  });
}
