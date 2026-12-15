import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

interface DbRow {
  id: number;
  full_name: string;
  total_score: number | null;
}

interface RankRow {
  rank: number;
  total_score: number | null;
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
    const subjectClause = subjectId != null && !Number.isNaN(subjectId) ? 'AND t.subject_id = $2' : '';
    const params: unknown[] = [limit];
    if (subjectId != null && !Number.isNaN(subjectId)) params.push(subjectId);

    const rows = await query<DbRow>(
      `SELECT s.id, s.full_name, COALESCE(SUM(t.score), 0) AS total_score
       FROM core_students s
       LEFT JOIN academic_adaptive_tests t
         ON t.student_id = s.id AND t.ended_at IS NOT NULL
         ${periodClause}
         ${subjectClause}
       WHERE s.enrollment_status = 'active'
       GROUP BY s.id, s.full_name
       HAVING COALESCE(SUM(t.score), 0) > 0
       ORDER BY total_score DESC
       LIMIT $1`,
      params
    );

    const leaderboard = rows.map((r, idx) => ({
      rank: idx + 1,
      studentId: Number(r.id),
      name: r.full_name,
      score: Number(r.total_score ?? 0),
      isCurrentUser: Number(r.id) === studentId,
    }));

    let myRank = leaderboard.find((r) => r.isCurrentUser) ?? null;
    if (!myRank) {
      const subjectClause2 =
        subjectId != null && !Number.isNaN(subjectId) ? 'AND t.subject_id = $1' : '';
      const studentParamIdx = subjectClause2 ? 2 : 1;
      const params2: unknown[] = [];
      if (subjectClause2) params2.push(subjectId);
      params2.push(studentId);

      const rankRows = await query<RankRow>(
        `WITH rankings AS (
           SELECT s.id, COALESCE(SUM(t.score), 0) AS total_score,
                  ROW_NUMBER() OVER (ORDER BY COALESCE(SUM(t.score), 0) DESC) AS rn
           FROM core_students s
           LEFT JOIN academic_adaptive_tests t
             ON t.student_id = s.id AND t.ended_at IS NOT NULL
             ${periodClause}
             ${subjectClause2}
           WHERE s.enrollment_status = 'active'
           GROUP BY s.id
         )
         SELECT rn AS rank, total_score
         FROM rankings
         WHERE id = $${studentParamIdx}`,
        params2
      );
      const r = rankRows[0];
      if (r) {
        myRank = {
          rank: Number(r.rank),
          studentId,
          name: session.user.fullName || 'You',
          score: Number(r.total_score ?? 0),
          isCurrentUser: true,
        };
      }
    }

    return NextResponse.json({ leaderboard, myRank, subject: subjectParam, period });
  } catch (err) {
    console.error('[api/leaderboard] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
