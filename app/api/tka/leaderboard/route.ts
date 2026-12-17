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

  const enrRows = await query<{ enrollment_id: number; run_id: number }>(
    `SELECT e.id AS enrollment_id, e.run_id
     FROM tka_enrollments e
     WHERE e.student_id = $1 AND e.status = 'active'
     ORDER BY e.created_at DESC LIMIT 1`,
    [studentId]
  );
  if (enrRows.length === 0) return NextResponse.json({ enrolled: false, entries: [] });

  const { enrollment_id, run_id } = enrRows[0];
  const lbKey = TKA_LB_KEY(run_id);

  let top20Raw: unknown = null;
  let myRank: number | null = null;
  let myScore: number | null = null;
  try {
    // Get top 20 from Redis ZSET
    top20Raw = await redis.zrange(lbKey, 0, 19, { rev: true, withScores: true });

    // Also get this student's rank if not in top 20
    myRank = await redis.zrevrank(lbKey, String(enrollment_id));
    myScore = await redis.zscore(lbKey, String(enrollment_id));
  } catch (e) {
    console.error('[tka/leaderboard] Redis error, using the database:', e);
    top20Raw = null;
  }

  // Parse entries
  const entries: { enrollmentId: number; xp: number }[] = [];
  if (Array.isArray(top20Raw)) {
    // Upstash returns alternating [member, score, member, score, ...]
    for (let i = 0; i < top20Raw.length; i += 2) {
      entries.push({
        enrollmentId: parseInt(String(top20Raw[i]), 10),
        xp: parseFloat(String(top20Raw[i + 1])),
      });
    }
  }

  if (entries.length === 0) {
    const rows = await leaderboardFromDb(run_id, enrollment_id, 20);
    entries.push(...rows.filter((r) => r.rank <= 20).map(({ enrollmentId, xp }) => ({ enrollmentId, xp })));
    const me = rows.find((r) => r.enrollmentId === enrollment_id);
    myRank = me ? me.rank - 1 : null;
    myScore = me?.xp ?? null;
  }

  // Enrich with student names
  const enrollmentIds = entries.map((e) => e.enrollmentId);
  if (!enrollmentIds.includes(enrollment_id) && myRank !== null) {
    enrollmentIds.push(enrollment_id);
  }

  let nameMap: Record<number, string> = {};
  if (enrollmentIds.length > 0) {
    const nameRows = await query<{ enrollment_id: number; display_name: string | null; full_name: string }>(
      `SELECT e.id AS enrollment_id, e.display_name, s.full_name
       FROM tka_enrollments e
       JOIN core_students s ON s.id = e.student_id
       WHERE e.id = ANY($1::int[])`,
      [enrollmentIds]
    );
    nameMap = Object.fromEntries(nameRows.map((r) => [r.enrollment_id, r.display_name ?? r.full_name]));
  }

  const enriched = entries.map((e, idx) => ({
    rank: idx + 1,
    enrollmentId: e.enrollmentId,
    name: nameMap[e.enrollmentId] ?? 'Siswa',
    xp: e.xp,
    isMe: e.enrollmentId === enrollment_id,
  }));

  // If student not in top 20, append their row
  const meInTop = enriched.some((e) => e.isMe);
  if (!meInTop && myRank !== null) {
    enriched.push({
      rank: myRank + 1,
      enrollmentId: enrollment_id,
      name: nameMap[enrollment_id] ?? 'Kamu',
      xp: parseFloat(String(myScore ?? 0)),
      isMe: true,
    });
  }

  return NextResponse.json({ enrolled: true, entries: enriched });
}
