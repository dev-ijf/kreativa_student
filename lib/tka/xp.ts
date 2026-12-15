import { query } from '@/lib/db';
import { TKA_XP_PER_ITEM } from './core';

type XpSource = 'practice_item' | 'tryout_item';

/**
 * Award XP for one item in a session.
 * Idempotent — the UNIQUE constraint on (enrollment_id, item_id, source)
 * means duplicate calls are silently ignored.
 */
export async function awardItemXP(
  enrollmentId: number,
  studentId: number,
  itemId: bigint | number | string,
  sessionId: string,
  mode: 'practice' | 'tryout' | 'diagnostic'
): Promise<number> {
  const source: XpSource = mode === 'tryout' ? 'tryout_item' : 'practice_item';
  const xp = TKA_XP_PER_ITEM[mode] ?? 10;

  await query(
    `INSERT INTO tka_xp_ledger (enrollment_id, student_id, source, item_id, session_id, xp)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT DO NOTHING`,
    [enrollmentId, studentId, source, String(itemId), sessionId, xp]
  );

  return xp;
}

/**
 * Award XP for all correctly-answered items in bulk and
 * update tka_enrollments.xp_total by the net new XP inserted.
 * Returns total XP actually awarded (0 for duplicates already in ledger).
 */
export async function awardSessionXP(
  enrollmentId: number,
  studentId: number,
  sessionId: string,
  mode: 'practice' | 'tryout' | 'diagnostic',
  correctItemIds: (bigint | number | string)[]
): Promise<number> {
  if (correctItemIds.length === 0) return 0;

  const source: XpSource = mode === 'tryout' ? 'tryout_item' : 'practice_item';
  const xpPerItem = TKA_XP_PER_ITEM[mode] ?? 10;

  // Bulk insert, ignore conflicts
  const valuePlaceholders = correctItemIds
    .map((_, i) => `($1, $2, $3, $${i + 5}, $4, ${xpPerItem})`)
    .join(', ');

  const params: unknown[] = [enrollmentId, studentId, source, sessionId, ...correctItemIds.map(String)];

  const inserted = await query<{ xp: number }>(
    `WITH ins AS (
       INSERT INTO tka_xp_ledger (enrollment_id, student_id, source, item_id, session_id, xp)
       VALUES ${valuePlaceholders}
       ON CONFLICT DO NOTHING
       RETURNING xp
     )
     SELECT COALESCE(SUM(xp), 0) AS xp FROM ins`,
    params
  );

  const totalXp = Number(inserted[0]?.xp ?? 0);

  if (totalXp > 0) {
    await query(
      `UPDATE tka_enrollments SET xp_total = xp_total + $1, last_active_at = now()
       WHERE id = $2`,
      [totalXp, enrollmentId]
    );
  }

  return totalXp;
}
