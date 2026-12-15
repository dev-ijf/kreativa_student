import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

interface DayRow {
  day_index: number;
  day_label: string;
  score: number | null;
  total_questions: number | null;
}

const DAY_LABELS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export async function GET(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const studentId = Number(session.user.studentId);
    const { searchParams } = new URL(req.url);
    const days = Math.max(1, Math.min(parseInt(searchParams.get('days') ?? '7'), 30));

    const rows = await query<DayRow>(
      `SELECT
         EXTRACT(DOW FROM gs.dt)::int AS day_index,
         TO_CHAR(gs.dt, 'Dy') AS day_label,
         COALESCE(SUM(t.score), 0) AS score,
         COALESCE(SUM(t.total_questions), 0) AS total_questions
       FROM generate_series(
         (NOW() AT TIME ZONE 'Asia/Jakarta')::date - ($2::int - 1),
         (NOW() AT TIME ZONE 'Asia/Jakarta')::date,
         INTERVAL '1 day'
       ) gs(dt)
       LEFT JOIN academic_adaptive_tests t
         ON t.student_id = $1
        AND t.ended_at IS NOT NULL
        AND (t.ended_at AT TIME ZONE 'Asia/Jakarta')::date = gs.dt::date
       GROUP BY gs.dt
       ORDER BY gs.dt ASC`,
      [studentId, days]
    );

    const activity = rows.map((r) => ({
      day: DAY_LABELS_ID[Number(r.day_index) % 7],
      score: Number(r.score ?? 0),
      questions: Number(r.total_questions ?? 0),
    }));

    return NextResponse.json({ activity });
  } catch (err) {
    console.error('[dashboard/activity] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
