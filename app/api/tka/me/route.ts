import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { leaderboardFromDb } from '@/lib/tka/leaderboard';
import { TKA_LB_KEY } from '@/lib/tka/redis-keys';

export async function GET(req: NextRequest) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;

  const rows = await query<{
    enrollment_id: number;
    xp_total: number;
    streak_current: number;
    streak_best: number;
    last_active_at: string | null;
    diagnostic_status: string;
    run_id: number;
    start_date: string;
    program_id: number;
    program_code: string;
    program_name: string;
    class_id: number | null;
  }>(
    `SELECT e.id AS enrollment_id, e.xp_total, e.streak_current, e.streak_best,
            e.last_active_at, e.diagnostic_status,
            pr.id AS run_id, pr.start_date,
            p.id AS program_id, p.code AS program_code, p.name AS program_name,
            e.class_id
     FROM tka_enrollments e
     JOIN tka_program_runs pr ON pr.id = e.run_id
     JOIN tka_programs p ON p.id = e.program_id
     WHERE e.student_id = $1 AND e.status = 'active'
     ORDER BY e.created_at DESC
     LIMIT 1`,
    [studentId]
  );

  if (rows.length === 0) {
    return NextResponse.json({ enrolled: false });
  }

  const enr = rows[0];

  // Leaderboard position from Redis
  let lbPosition: number | null = null;
  try {
    const rank = await redis.zrevrank(TKA_LB_KEY(enr.run_id), String(enr.enrollment_id));
    if (rank !== null) lbPosition = Number(rank) + 1;
  } catch {
    // Redis miss is fine
  }
  if (lbPosition === null && enr.xp_total > 0) {
    const rows = await leaderboardFromDb(enr.run_id, enr.enrollment_id, 0);
    lbPosition = rows[0]?.rank ?? null;
  }

  return NextResponse.json({
    enrolled: true,
    enrollmentId: enr.enrollment_id,
    xp: enr.xp_total,
    streakCurrent: enr.streak_current,
    streakBest: enr.streak_best,
    lastActiveAt: enr.last_active_at,
    diagnosticStatus: enr.diagnostic_status,
    runId: enr.run_id,
    startDate: enr.start_date,
    programId: enr.program_id,
    programCode: enr.program_code,
    programName: enr.program_name,
    classId: enr.class_id,
    lbPosition,
  });
}
