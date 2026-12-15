import { query } from '@/lib/db';

export type MasteryLevel = 'belum' | 'berkembang' | 'cakap' | 'kuasai';

function windowAccuracyToLevel(accuracy: number): MasteryLevel {
  if (accuracy >= 0.8) return 'kuasai';
  if (accuracy >= 0.6) return 'cakap';
  if (accuracy >= 0.4) return 'berkembang';
  return 'belum';
}

/**
 * Recompute mastery for one skill from last 10 responses.
 * Upserts tka_mastery row.
 */
export async function updateMastery(
  enrollmentId: number,
  skillId: number,
  studentId: number
): Promise<void> {
  // Last 10 responses for this skill across all sessions of this enrollment
  const rows = await query<{ is_correct: boolean; answered_at: string }>(
    `SELECT r.is_correct, r.answered_at
     FROM tka_responses r
     JOIN tka_sessions s ON s.id = r.session_id
     JOIN tka_items i ON i.id = r.item_id
     WHERE s.enrollment_id = $1
       AND i.skill_id = $2
       AND r.answered_at IS NOT NULL
     ORDER BY r.answered_at DESC
     LIMIT 10`,
    [enrollmentId, skillId]
  );

  if (rows.length === 0) return;

  const correct = rows.filter((r) => r.is_correct).length;
  const windowAccuracy = correct / rows.length;
  const level = windowAccuracyToLevel(windowAccuracy);

  await query(
    `INSERT INTO tka_mastery
       (enrollment_id, skill_id, student_id, attempts, correct, window_accuracy, level, last_practiced_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now())
     ON CONFLICT (enrollment_id, skill_id)
     DO UPDATE SET
       attempts = tka_mastery.attempts + EXCLUDED.attempts,
       correct  = tka_mastery.correct  + EXCLUDED.correct,
       window_accuracy = EXCLUDED.window_accuracy,
       level = EXCLUDED.level,
       last_practiced_at = now(),
       updated_at = now()`,
    [enrollmentId, skillId, studentId, rows.length, correct, windowAccuracy, level]
  );
}

/** Update mastery for a batch of (skillId → isCorrect[]) at once */
export async function updateMasteryBatch(
  enrollmentId: number,
  studentId: number,
  skillIds: number[]
): Promise<void> {
  const unique = [...new Set(skillIds)];
  await Promise.all(unique.map((s) => updateMastery(enrollmentId, s, studentId)));
}
