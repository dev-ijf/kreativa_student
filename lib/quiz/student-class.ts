import { query } from '@/lib/db';
import { gradeNumberExpr } from '@/lib/quiz/grade-match';

export interface ActiveClassRow {
  class_id: number | null;
  level_grade_id: number | null;
  academic_year_id: number | null;
  /** Class number 1–12, or null when the level has none (e.g. kindergarten). */
  grade_number: number | null;
}

/**
 * The student's active class. The level in the class history is used first. When it has no
 * class number (e.g. "S1"), the level of the class itself is used instead.
 */
export async function fetchActiveClass(studentId: number): Promise<ActiveClassRow | null> {
  const rows = await query<ActiveClassRow>(
    `SELECT class_id, academic_year_id,
       COALESCE(history_grade, class_grade) AS grade_number,
       CASE
         WHEN history_grade IS NOT NULL THEN history_level_id
         WHEN class_grade IS NOT NULL THEN class_level_id
         ELSE COALESCE(history_level_id, class_level_id)
       END AS level_grade_id
     FROM (
       SELECT h.class_id, h.academic_year_id,
         h.level_grade_id AS history_level_id, c.level_grade_id AS class_level_id,
         ${gradeNumberExpr('hg', 'hs')} AS history_grade,
         ${gradeNumberExpr('cg', 'cs')} AS class_grade
       FROM core_student_class_histories h
       LEFT JOIN core_level_grades hg ON hg.id = h.level_grade_id
       LEFT JOIN core_schools hs ON hs.id = hg.school_id
       LEFT JOIN core_classes c ON c.id = h.class_id
       LEFT JOIN core_level_grades cg ON cg.id = c.level_grade_id
       LEFT JOIN core_schools cs ON cs.id = cg.school_id
       WHERE h.student_id = $1 AND h.status = 'active'
       ORDER BY h.id DESC LIMIT 1
     ) active`,
    [studentId]
  );
  return rows[0] ?? null;
}
