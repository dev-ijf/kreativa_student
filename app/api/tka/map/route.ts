import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;

  // Get enrollment
  const enrRows = await query<{
    enrollment_id: number;
    run_id: number;
    program_id: number;
  }>(
    `SELECT e.id AS enrollment_id, e.run_id, e.program_id
     FROM tka_enrollments e
     WHERE e.student_id = $1 AND e.status = 'active'
     ORDER BY e.created_at DESC LIMIT 1`,
    [studentId]
  );

  if (enrRows.length === 0) {
    return NextResponse.json({ enrolled: false, weeks: [] });
  }

  const { enrollment_id, run_id, program_id } = enrRows[0];

  const weeks = await query<{
    week_no: number;
    title: string;
    legacy_dates_label: string | null;
    total_sets: string;
    done_sets: string;
    best_stars: string | null;
    has_tryout: boolean;
    tryout_open: boolean;
  }>(
    `SELECT
       w.week_no,
       w.title,
       w.legacy_dates_label,
       COUNT(DISTINCT ps.id)                                            AS total_sets,
       COUNT(DISTINCT CASE WHEN dc.enrollment_id IS NOT NULL THEN ps.id END) AS done_sets,
       MAX(dc.stars)                                                    AS best_stars,
       bool_or(ts.id IS NOT NULL)                                       AS has_tryout,
       COALESCE(bool_or(ts.opens_at <= now() AND ts.closes_at >= now()), false) AS tryout_open
     FROM tka_weeks w
     LEFT JOIN tka_practice_sets ps ON ps.week_id = w.id AND ps.status = 'published'
     LEFT JOIN tka_day_completions dc
            ON dc.practice_set_id = ps.id AND dc.enrollment_id = $1
     LEFT JOIN tka_tryout_blueprints tb ON tb.week_id = w.id
     LEFT JOIN tka_tryout_forms tf ON tf.blueprint_id = tb.id AND tf.form_role = 'official'
     LEFT JOIN tka_tryout_schedules ts ON ts.form_id = tf.id AND ts.run_id = $2
     WHERE w.program_id = $3
     GROUP BY w.week_no, w.title, w.legacy_dates_label
     ORDER BY w.week_no`,
    [enrollment_id, run_id, program_id]
  );

  return NextResponse.json({
    enrolled: true,
    enrollmentId: enrollment_id,
    weeks: weeks.map((w) => ({
      weekNo: w.week_no,
      title: w.title,
      datesLabel: w.legacy_dates_label,
      totalSets: Number(w.total_sets),
      doneSets: Number(w.done_sets),
      bestStars: w.best_stars !== null ? Number(w.best_stars) : null,
      hasTryout: w.has_tryout,
      tryoutOpen: w.tryout_open,
    })),
  });
}
