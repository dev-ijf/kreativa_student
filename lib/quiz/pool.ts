import { query } from '@/lib/db';
import { sameGradeIdsSql } from '@/lib/quiz/grade-match';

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
