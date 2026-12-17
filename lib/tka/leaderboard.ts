import { query } from '@/lib/db';

export interface LeaderboardRow {
  enrollmentId: number;
  rank: number;
  xp: number;
}

/**
 * Leaderboard straight from tka_enrollments.xp_total: the top `limit` plus the given student.
 * Only for when the Redis ZSET is empty or unreachable (e.g. local development).
 */
export async function leaderboardFromDb(
  runId: number,
  enrollmentId: number,
  limit: number
): Promise<LeaderboardRow[]> {
  const rows = await query<{ enrollment_id: number; rank: string; xp_total: number }>(
    `SELECT enrollment_id, rank, xp_total
     FROM (
       SELECT e.id AS enrollment_id, e.xp_total,
              ROW_NUMBER() OVER (ORDER BY e.xp_total DESC, e.id) AS rank
       FROM tka_enrollments e
       WHERE e.run_id = $1 AND e.status = 'active' AND e.xp_total > 0
         AND (e.show_on_leaderboard OR e.id = $2)
     ) ranked
     WHERE rank <= $3 OR enrollment_id = $2
     ORDER BY rank`,
    [runId, enrollmentId, limit]
  );
  return rows.map((r) => ({ enrollmentId: r.enrollment_id, rank: Number(r.rank), xp: r.xp_total }));
}
