import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { sameStageSql, stageOf } from '@/lib/quiz/stage';
import { fetchActiveClass } from '@/lib/quiz/student-class';

interface StatsRow {
  total_tests: number | null;
  total_score: number | null;
  total_q_answered: number | null;
  week_score: number | null;
  best_streak: number | null;
}

interface OvrRow {
  ovr: number | null;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const studentId = Number(session.user.studentId);

    const statsRows = await query<StatsRow>(
      `SELECT
         COUNT(t.id) FILTER (WHERE t.ended_at IS NOT NULL AND t.total_questions > 0) AS total_tests,
         COALESCE(SUM(t.score), 0) AS total_score,
         (
           SELECT COUNT(*)::int
           FROM academic_adaptive_questions q
           JOIN academic_adaptive_tests qt ON qt.id = q.adaptive_test_id
           WHERE qt.student_id = $1
         ) AS total_q_answered,
         COALESCE(SUM(t.score) FILTER (WHERE t.ended_at >= NOW() - INTERVAL '7 days'), 0)
           AS week_score,
         COALESCE(MAX(t.streak_max), 0) AS best_streak
       FROM academic_adaptive_tests t
       WHERE t.student_id = $1`,
      [studentId]
    );
    const r = statsRows[0] ?? {
      total_tests: 0,
      total_score: 0,
      total_q_answered: 0,
      week_score: 0,
      best_streak: 0,
    };

    // OVR: average of latest mastery_level across subjects of the student's own school stage.
    const stage = stageOf((await fetchActiveClass(studentId))?.grade_number);
    const ovrRows = await query<OvrRow>(
      `WITH latest AS (
         SELECT DISTINCT ON (t.subject_id) t.subject_id, t.mastery_level
         FROM academic_adaptive_tests t
         WHERE t.student_id = $1 AND t.ended_at IS NOT NULL AND t.total_questions > 0
           AND ${sameStageSql('t', '$2')}
         ORDER BY t.subject_id, t.ended_at DESC
       )
       SELECT ROUND(AVG(mastery_level) * 100)::int AS ovr FROM latest`,
      [studentId, stage]
    );
    const ovr = Number(ovrRows[0]?.ovr ?? 0);

    const totalTests = Number(r.total_tests ?? 0);
    const totalScore = Number(r.total_score ?? 0);
    const avgScore = totalTests > 0 ? Math.round(totalScore / totalTests) : 0;

    return NextResponse.json({
      totalTests,
      totalScore,
      totalQAnswered: Number(r.total_q_answered ?? 0),
      weekScore: Number(r.week_score ?? 0),
      avgScore,
      bestStreak: Number(r.best_streak ?? 0),
      ovr,
    });
  } catch (err) {
    console.error('[dashboard/stats] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
