import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { sameStageSql, stageOf } from '@/lib/quiz/stage';
import { fetchActiveClass } from '@/lib/quiz/student-class';

const WEEKS = 5;

/** Mastery per subject at the end of each of the last WEEKS weeks, oldest first. */
export async function GET(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const studentId = Number(session.user.studentId);

    const stage = stageOf((await fetchActiveClass(studentId))?.grade_number);

    const rows = await query<{ subject_id: number; mastery: number | null }>(
      `SELECT s.subject_id,
              (
                SELECT t.mastery_level
                FROM academic_adaptive_tests t
                WHERE t.student_id = $1 AND t.subject_id = s.subject_id
                  AND t.ended_at IS NOT NULL AND t.total_questions > 0
                  AND ${sameStageSql('t', '$3')}
                  AND t.ended_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Jakarta'
                      < DATE_TRUNC('week', NOW() AT TIME ZONE 'Asia/Jakarta') + (w.idx - $2::int + 2) * INTERVAL '1 week'
                ORDER BY t.ended_at DESC
                LIMIT 1
              ) AS mastery
       FROM (
         SELECT DISTINCT own.subject_id
         FROM academic_adaptive_tests own
         WHERE own.student_id = $1 AND own.ended_at IS NOT NULL AND own.total_questions > 0
           AND ${sameStageSql('own', '$3')}
       ) s
       CROSS JOIN generate_series(0, $2::int - 1) w(idx)
       ORDER BY s.subject_id, w.idx`,
      [studentId, WEEKS, stage]
    );

    const bySubject = new Map<number, number[]>();
    for (const r of rows) {
      const id = Number(r.subject_id);
      bySubject.set(id, [...(bySubject.get(id) ?? []), Number(r.mastery ?? 0)]);
    }
    const trend = [...bySubject].map(([subjectId, points]) => ({ subjectId, points }));

    return NextResponse.json({ trend, weeks: WEEKS });
  } catch (err) {
    console.error('[dashboard/trend] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
