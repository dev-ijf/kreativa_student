// Shared cache key helpers and types for the quiz hot path.
// This file must have ZERO imports from next-auth, next/server, lib/db, etc.
// It is imported by both Node.js and Edge Runtime route files.

export const QUESTIONS_PER_SESSION = 10;

export interface QAnswerEntry {
  correct_answer: string;
  explanation: string;
  grade_band: string;
  subject_id: number;
  question_type: string;
  options_json: unknown;
  question_text: string;
  blooms_taxonomy: string;
  hints_json: unknown;
  difficulty: number;
  chart_type: string | null;
  chart_data: unknown;
  illustration_url: string | null;
  sub_topic: string | null;
}

export function poolCacheKey(subjectId: number, levelGradeId: number | null): string {
  return `cache:q:${subjectId}:${levelGradeId ?? 'null'}`;
}

export function answerCacheKey(subjectId: number, levelGradeId: number | null): string {
  return `cache:qa:${subjectId}:${levelGradeId ?? 'null'}`;
}
