import { query } from '@/lib/db';
import { gradeNumberExpr } from '@/lib/quiz/grade-match';
import type { ActiveClassRow } from '@/lib/quiz/student-class';

// School stage (jenjang): SD is class 1–6, SMP is 7–9, SMA is 10–12.
export type Stage = 'SD' | 'SMP' | 'SMA';

export function stageOf(gradeNumber: number | null | undefined): Stage | null {
  if (gradeNumber == null) return null;
  return gradeNumber <= 6 ? 'SD' : gradeNumber <= 9 ? 'SMP' : 'SMA';
}

export function parseStage(value: unknown): Stage | null {
  return value === 'SD' || value === 'SMP' || value === 'SMA' ? value : null;
}

/** Class number that a test was taken for, as a subquery on `<alias>.level_grade_id`. */
export function testGradeSql(testAlias: string): string {
  return `(SELECT ${gradeNumberExpr('tg', 'ts')}
    FROM core_level_grades tg JOIN core_schools ts ON ts.id = tg.school_id
    WHERE tg.id = ${testAlias}.level_grade_id)`;
}

/**
 * Keeps tests from the student's own stage, so practice from another stage does not change
 * their own mastery. `stageParam` is e.g. $2; tests without a class number count as their own.
 */
export function sameStageSql(testAlias: string, stageParam: string): string {
  return `(${stageParam}::text IS NULL OR COALESCE(
    (SELECT CASE WHEN x.n <= 6 THEN 'SD' WHEN x.n <= 9 THEN 'SMP' WHEN x.n > 9 THEN 'SMA' END
     FROM (SELECT ${testGradeSql(testAlias)} AS n) x),
    ${stageParam}::text) = ${stageParam}::text)`;
}

export interface PracticeOption {
  subjectId: number;
  stage: Stage;
  gradeNumber: number;
  levelGradeId: number;
  /** Languages of the questions, e.g. ['ID'] */
  langs: string[];
}

/**
 * What the student can practise: one option per subject and stage.
 * The class used is the student's own, or the nearest one in that stage that has questions.
 */
export async function fetchPracticeOptions(
  me: Pick<ActiveClassRow, 'grade_number' | 'level_grade_id'>
): Promise<{ own: PracticeOption[]; others: PracticeOption[] }> {
  const rows = await query<{ subject_id: number; n: number; level_grade_id: number; langs: string | null }>(
    `SELECT subject_id, n, MIN(level_grade_id)::int AS level_grade_id,
            STRING_AGG(DISTINCT UPPER(lang), ',') AS langs
     FROM (
       SELECT b.subject_id, b.level_grade_id, b.lang, ${gradeNumberExpr('g', 's')} AS n
       FROM academic_adaptive_questions_bank b
       JOIN core_level_grades g ON g.id = b.level_grade_id
       JOIN core_schools s ON s.id = g.school_id
       WHERE b.is_approved = TRUE
     ) graded
     WHERE n IS NOT NULL
     GROUP BY subject_id, n`
  );
  const myGrade = me.grade_number == null ? null : Number(me.grade_number);
  const from = myGrade ?? 0;
  const best = new Map<string, PracticeOption>();
  // On a tie the lower class wins, because it is the safer start
  const sorted = [...rows].sort(
    (a, b) => Math.abs(Number(a.n) - from) - Math.abs(Number(b.n) - from) || Number(a.n) - Number(b.n)
  );
  for (const r of sorted) {
    const gradeNumber = Number(r.n);
    const stage = stageOf(gradeNumber)!;
    const key = `${r.subject_id}:${stage}`;
    if (best.has(key)) continue;
    best.set(key, {
      subjectId: Number(r.subject_id),
      stage,
      gradeNumber,
      levelGradeId: gradeNumber === myGrade ? Number(me.level_grade_id) : Number(r.level_grade_id),
      langs: (r.langs ?? '').split(',').filter(Boolean),
    });
  }
  const all = [...best.values()].sort((a, b) => a.gradeNumber - b.gradeNumber || a.subjectId - b.subjectId);
  const myStage = stageOf(myGrade);
  return {
    own: all.filter((o) => o.stage === myStage).sort((a, b) => a.subjectId - b.subjectId),
    others: all.filter((o) => o.stage !== myStage),
  };
}
