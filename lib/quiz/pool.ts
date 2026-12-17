import { query } from '@/lib/db';
import { MAX_GRADE_DISTANCE, type GradeDirection } from '@/lib/irt/engine';
import { gradeNumberExpr, sameGradeIdsSql } from '@/lib/quiz/grade-match';

export interface BankRow {
  id: number;
  question_text: string;
  options_json: unknown;
  difficulty: number;
  blooms_taxonomy: string;
  hints_json: unknown;
  question_type: string;
  chart_type: string | null;
  chart_data: unknown;
  illustration_url: string | null;
  sub_topic: string | null;
  correct_answer: string;
  explanation: string;
  grade_band: string;
  subject_id: number;
}

const COLUMNS = `id, question_text, options_json, difficulty, blooms_taxonomy,
  hints_json, question_type, chart_type, chart_data,
  illustration_url, sub_topic, correct_answer, explanation,
  grade_band, subject_id`;

// Copies of a question can differ only in their image link or spacing
const STEM = `btrim(regexp_replace(regexp_replace(question_text, '<img[^>]*>', '', 'gi'), '\\s+', ' ', 'g'))`;

/**
 * Approved questions for a subject and class number, in random order.
 * Campuses share one pool and some questions are stored once per campus, so only the
 * oldest copy is used: otherwise a correctly answered question could come back under another id.
 */
export function fetchQuestionPool(subjectId: number, levelGradeId: number): Promise<BankRow[]> {
  return query<BankRow>(
    `SELECT ${COLUMNS}
     FROM (
       SELECT DISTINCT ON (${STEM}, correct_answer) ${COLUMNS}
       FROM academic_adaptive_questions_bank
       WHERE subject_id = $1 AND is_approved = TRUE
         AND level_grade_id IN (${sameGradeIdsSql('$2')})
       ORDER BY ${STEM}, correct_answer, id
     ) unique_questions
     ORDER BY RANDOM()
     LIMIT 500`,
    [subjectId, levelGradeId]
  );
}

export interface NeighbourRow extends BankRow {
  grade_number: number;
  /** Class of the question minus the student's class, e.g. -2 */
  grade_offset: number;
}

/**
 * Approved questions from the classes just below or just above the student's class,
 * only in a language the student's own class has for this subject.
 */
export function fetchNeighbourPool(
  subjectId: number,
  levelGradeId: number,
  direction: GradeDirection
): Promise<NeighbourRow[]> {
  const [from, to] = direction === 'lower' ? [-MAX_GRADE_DISTANCE, -1] : [1, MAX_GRADE_DISTANCE];
  return query<NeighbourRow>(
    `WITH mine AS (
       SELECT ${gradeNumberExpr('g', 's')} AS n
       FROM core_level_grades g JOIN core_schools s ON s.id = g.school_id
       WHERE g.id = $2
     ), grades AS (
       SELECT g.id AS grade_id, ${gradeNumberExpr('g', 's')} AS n
       FROM core_level_grades g JOIN core_schools s ON s.id = g.school_id
     )
     SELECT ${COLUMNS}, grade_number, grade_offset
     FROM (
       SELECT DISTINCT ON (grades.n, ${STEM}, correct_answer) ${COLUMNS},
         grades.n AS grade_number, grades.n - mine.n AS grade_offset
       FROM academic_adaptive_questions_bank
       JOIN grades ON grades.grade_id = level_grade_id
       CROSS JOIN mine
       WHERE subject_id = $1 AND is_approved = TRUE
         AND grades.n - mine.n BETWEEN $3::int AND $4::int
         AND UPPER(lang) IN (
           SELECT UPPER(own.lang) FROM academic_adaptive_questions_bank own
           WHERE own.subject_id = $1 AND own.is_approved = TRUE
             AND own.level_grade_id IN (${sameGradeIdsSql('$2')})
         )
       ORDER BY grades.n, ${STEM}, correct_answer, id
     ) unique_questions
     ORDER BY RANDOM()
     LIMIT 500`,
    [subjectId, levelGradeId, from, to]
  );
}

/** One approved question, with its class compared to the student's class. */
export async function fetchBankQuestion(
  questionId: number,
  subjectId: number,
  levelGradeId: number | null
): Promise<(BankRow & { grade_offset: number | null }) | null> {
  const rows = await query<BankRow & { grade_offset: number | null }>(
    `SELECT ${COLUMNS},
       (SELECT ${gradeNumberExpr('g', 's')}
        FROM core_level_grades g JOIN core_schools s ON s.id = g.school_id
        WHERE g.id = academic_adaptive_questions_bank.level_grade_id)
       - (SELECT ${gradeNumberExpr('g', 's')}
          FROM core_level_grades g JOIN core_schools s ON s.id = g.school_id
          WHERE g.id = $3) AS grade_offset
     FROM academic_adaptive_questions_bank
     WHERE id = $1 AND subject_id = $2 AND is_approved = TRUE
     LIMIT 1`,
    [questionId, subjectId, levelGradeId]
  );
  return rows[0] ?? null;
}
