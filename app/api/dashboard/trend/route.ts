import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

interface WeekRow {
  subject_id: number;
  name_en: string;
  name_id: string;
  week_index: number;
  mastery: number | null;
}

interface SubjectStatRow {
  subject_id: number;
  name_en: string;
  name_id: string;
  mastery: number | null;
}

const WEEKS = 5;

export async function GET(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const studentId = Number(session.user.studentId);

    // For each (subject, week_index 0..4) take the latest mastery_level from completed tests.
    // If none in that week, carry forward the previous week's value.
    const rows = await query<WeekRow>(
      `WITH weeks AS (
         SELECT
           gs.idx AS week_index,
           DATE_TRUNC('week', NOW() - (($1::int - 1 - gs.idx) || ' weeks')::interval) AS wk_start
         FROM generate_series(0, $1::int - 1) gs(idx)
       ),
       per_subject_week AS (
         SELECT
           t.subject_id,
           sub.name_en,
           COALESCE(sub.name_id, sub.name_en) AS name_id,
           w.week_index,
           (
             SELECT t2.mastery_level
             FROM academic_adaptive_tests t2
             WHERE t2.student_id = $2
               AND t2.subject_id = t.subject_id
               AND t2.ended_at IS NOT NULL
               AND t2.ended_at >= w.wk_start
               AND t2.ended_at < w.wk_start + INTERVAL '7 days'
             ORDER BY t2.ended_at DESC
             LIMIT 1
           ) AS mastery
         FROM weeks w
         CROSS JOIN academic_adaptive_tests t
         JOIN academic_subjects sub ON sub.id = t.subject_id
         WHERE t.student_id = $2 AND t.ended_at IS NOT NULL
         GROUP BY t.subject_id, sub.name_en, sub.name_id, w.week_index, w.wk_start
       )
       SELECT subject_id, name_en, name_id, week_index, mastery
       FROM per_subject_week
       ORDER BY subject_id, week_index`,
      [WEEKS, studentId]
    );

    // Group rows by subject and emit a length-WEEKS array, carrying forward mastery values.
    const bySubject = new Map<
      number,
      { nameEn: string; nameId: string; series: (number | null)[] }
    >();
    for (const r of rows) {
      const sId = Number(r.subject_id);
      const entry =
        bySubject.get(sId) ?? {
          nameEn: r.name_en,
          nameId: r.name_id,
          series: Array.from({ length: WEEKS }, () => null),
        };
      const idx = Number(r.week_index);
      if (idx >= 0 && idx < WEEKS) {
        entry.series[idx] = r.mastery == null ? null : Number(r.mastery);
      }
      bySubject.set(sId, entry);
    }
    const trend = Array.from(bySubject.entries()).map(([subjectId, v]) => {
      const filled: number[] = [];
      let last = 0;
      for (const x of v.series) {
        if (x == null) filled.push(last);
        else {
          last = x;
          filled.push(x);
        }
      }
      return { subjectId, subjectName: v.nameId, nameEn: v.nameEn, nameId: v.nameId, points: filled };
    });

    // Current per-subject stats (latest mastery as theta).
    const statsRows = await query<SubjectStatRow>(
      `SELECT sub.id AS subject_id, sub.name_en, COALESCE(sub.name_id, sub.name_en) AS name_id,
         (
           SELECT t.mastery_level
           FROM academic_adaptive_tests t
           WHERE t.student_id = $1 AND t.subject_id = sub.id AND t.ended_at IS NOT NULL
           ORDER BY t.ended_at DESC
           LIMIT 1
         ) AS mastery
       FROM academic_subjects sub
       ORDER BY sub.id ASC
       LIMIT 50`,
      [studentId]
    );
    const subjectStats = statsRows.map((r) => ({
      subjectId: Number(r.subject_id),
      subjectName: r.name_id,
      nameEn: r.name_en,
      nameId: r.name_id,
      theta: Number(r.mastery ?? 0),
      mastery: Math.round(Number(r.mastery ?? 0) * 100),
    }));

    return NextResponse.json({ trend, subjectStats, weeks: WEEKS });
  } catch (err) {
    console.error('[dashboard/trend] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
