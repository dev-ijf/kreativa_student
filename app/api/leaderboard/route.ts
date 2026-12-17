import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

interface RankRow {
  id: number;
  full_name: string;
  total_score: number;
  rank: number;
}

type Period = 'alltime' | 'weekly' | 'monthly';

function periodWhereClause(period: Period): string {
  if (period === 'weekly') return "AND t.ended_at >= NOW() - INTERVAL '7 days'";
  if (period === 'monthly') return "AND t.ended_at >= NOW() - INTERVAL '30 days'";
  return '';
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json(
        { error: 'Unauthorized', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }
    const studentId = Number(session.user.studentId);

    const { searchParams } = new URL(req.url);
    const subjectParam = searchParams.get('subject') ?? 'all';
    const periodParam = (searchParams.get('period') ?? 'alltime') as Period;
    const period: Period =
      periodParam === 'weekly' || periodParam === 'monthly' ? periodParam : 'alltime';
    const limit = Math.max(1, Math.min(parseInt(searchParams.get('limit') ?? '50'), 100));

    const subjectId =
      subjectParam === 'all' || subjectParam === '' ? null : parseInt(subjectParam, 10);

    const periodClause = periodWhereClause(period);
    const params: unknown[] = [studentId, limit];
    let subjectClause = '';
    if (subjectId != null && !Number.isNaN(subjectId)) {
      params.push(subjectId);
      subjectClause = 'AND t.subject_id = $3';
    }

    // Students only see names from their own school.
    const rows = await query<RankRow>(
      `WITH totals AS (
         SELECT s.id, s.full_name, SUM(t.score) AS total_score
         FROM academic_adaptive_tests t
         JOIN core_students s ON s.id = t.student_id
         WHERE t.ended_at IS NOT NULL
           AND s.enrollment_status = 'active'
           AND s.school_id = (SELECT me.school_id FROM core_students me WHERE me.id = $1)
           ${periodClause}
           ${subjectClause}
         GROUP BY s.id, s.full_name
         HAVING SUM(t.score) > 0
       ), ranked AS (
         SELECT id, full_name, total_score,
                ROW_NUMBER() OVER (ORDER BY total_score DESC, id) AS rank
         FROM totals
       )
       SELECT id, full_name, total_score, rank
       FROM ranked
       WHERE rank <= $2 OR id = $1
       ORDER BY rank`,
      params
    );

    const all = rows.map((r) => ({
      rank: Number(r.rank),
      studentId: Number(r.id),
      name: r.full_name,
      score: Number(r.total_score),
      isCurrentUser: Number(r.id) === studentId,
    }));
    const leaderboard = all.filter((r) => r.rank <= limit);
    const myRank = all.find((r) => r.isCurrentUser) ?? null;

    return NextResponse.json({ leaderboard, myRank, subject: subjectParam, period });
  } catch (err) {
    console.error('[api/leaderboard] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
