import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

/**
 * GET /api/tka/tryout-packages
 * Subjects and fixed Try Out packages (not tied to a chapter) for the student's level, with the student's progress.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const studentId = session.user.studentId;

    const enrRows = await query<{ enrollment_id: number; level_id: number; level_code: string }>(
      `SELECT e.id AS enrollment_id, p.level_id, l.code AS level_code
       FROM tka_enrollments e
       JOIN tka_programs p ON p.id = e.program_id
       JOIN tka_levels l ON l.id = p.level_id
       WHERE e.student_id = $1 AND e.status = 'active'
       ORDER BY e.created_at DESC LIMIT 1`,
      [studentId]
    );
    if (enrRows.length === 0) {
      return NextResponse.json({ level: null, subjects: [] });
    }
    const { enrollment_id, level_id, level_code } = enrRows[0];

    const rows = await query<{
      subject_code: string;
      subject_name: string;
      sort_order: number;
      form_id: number;
      form_code: string;
      package_name: string;
      total_items: number;
      duration_min: number;
      attempts: string;
      in_progress: boolean;
      best_score: string | null;
      last_session_id: string | null;
    }>(
      `SELECT s.code AS subject_code, s.name_id AS subject_name, s.sort_order,
              tf.id AS form_id, tf.form_code, tb.name AS package_name, tb.total_items, tb.duration_min,
              COALESCE(st.attempts, 0) AS attempts,
              COALESCE(st.in_progress, false) AS in_progress,
              st.best_score::text AS best_score,
              st.last_session_id
       FROM tka_programs p
       JOIN tka_subjects s ON s.id = p.subject_id
       JOIN tka_tryout_blueprints tb ON tb.program_id = p.id AND tb.status = 'published' AND tb.week_id IS NULL
       JOIN tka_tryout_forms tf ON tf.blueprint_id = tb.id
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS attempts,
                bool_or(x.status = 'in_progress') AS in_progress,
                MAX(x.score_pct) FILTER (WHERE x.status = 'submitted') AS best_score,
                (ARRAY_AGG(x.id::text ORDER BY x.started_at DESC) FILTER (WHERE x.status = 'submitted'))[1] AS last_session_id
         FROM tka_sessions x
         WHERE x.enrollment_id = $2 AND x.tryout_form_id = tf.id AND x.tryout_schedule_id IS NULL AND x.mode = 'tryout'
       ) st ON true
       WHERE p.code LIKE 'BANK\\_%' AND p.level_id = $1
       ORDER BY s.sort_order, s.code, tf.form_code
       LIMIT 600`,
      [level_id, enrollment_id]
    );

    const subjects: {
      code: string;
      name: string;
      packages: {
        formId: number;
        formCode: string;
        name: string;
        totalItems: number;
        durationMin: number;
        attempts: number;
        inProgress: boolean;
        bestScore: number | null;
        lastSessionId: string | null;
      }[];
    }[] = [];
    for (const r of rows) {
      let subj = subjects.find((x) => x.code === r.subject_code);
      if (!subj) {
        subj = { code: r.subject_code, name: r.subject_name, packages: [] };
        subjects.push(subj);
      }
      subj.packages.push({
        formId: Number(r.form_id),
        formCode: r.form_code,
        name: r.package_name,
        totalItems: Number(r.total_items),
        durationMin: Number(r.duration_min),
        attempts: Number(r.attempts),
        inProgress: r.in_progress,
        bestScore: r.best_score !== null ? parseFloat(r.best_score) : null,
        lastSessionId: r.last_session_id,
      });
    }

    return NextResponse.json({ level: level_code, subjects });
  } catch (err) {
    console.error('[tryout-packages] error:', err);
    return NextResponse.json({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
