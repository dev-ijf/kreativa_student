import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

interface TestRow {
  id: number;
  subject_id: number;
  name_en: string;
  name_id: string;
  score: number | null;
  mastery_level: number | null;
  started_at: string | null;
  ended_at: string | null;
  total_questions: number | null;
  correct_count: number | null;
  streak_max: number | null;
  duration_seconds: number | null;
}

interface AnswerRow {
  id: number;
  bank_question_id: number | null;
  question_text: string;
  options_json: unknown;
  correct_answer: string | null;
  student_answer: string | null;
  is_correct: boolean | null;
  score_gained: number | null;
  difficulty: number | null;
  blooms_taxonomy: string | null;
  question_type: string | null;
  chart_type: string | null;
  chart_data: unknown;
  illustration_url: string | null;
  hints_json: unknown;
  explanation: string | null;
  sub_topic: string | null;
  answered_at: string | null;
}

function parseJsonField(v: unknown): unknown {
  if (v == null) return null;
  if (typeof v === 'string') {
    try {
      return JSON.parse(v);
    } catch {
      return v;
    }
  }
  return v;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json(
        { error: 'Unauthorized', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }
    const studentId = Number(session.user.studentId);
    const { testId: testIdStr } = await params;
    const testId = parseInt(testIdStr, 10);
    if (Number.isNaN(testId)) {
      return NextResponse.json(
        { error: 'Invalid test ID', code: 'INVALID_INPUT' },
        { status: 400 }
      );
    }

    const testRows = await query<TestRow>(
      `SELECT
         t.id, t.subject_id, sub.name_en, COALESCE(sub.name_id, sub.name_en) AS name_id,
         t.score, t.mastery_level, t.started_at, t.ended_at,
         t.total_questions, t.correct_count, t.streak_max, t.duration_seconds
       FROM academic_adaptive_tests t
       JOIN academic_subjects sub ON sub.id = t.subject_id
       WHERE t.id = $1 AND t.student_id = $2`,
      [testId, studentId]
    );
    const test = testRows[0];
    if (!test) {
      return NextResponse.json(
        { error: 'Test not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    const answerRows = await query<AnswerRow>(
      `SELECT
         q.id, q.bank_question_id, q.question_text, q.options_json,
         q.correct_answer, q.student_answer, q.is_correct, q.score_gained,
         q.difficulty, q.blooms_taxonomy, q.question_type, q.chart_type,
         q.chart_data, q.illustration_url, q.hints_json, q.explanation,
         q.sub_topic, q.answered_at
       FROM academic_adaptive_questions q
       WHERE q.adaptive_test_id = $1
       ORDER BY q.answered_at ASC, q.id ASC
       LIMIT 50`,
      [testId]
    );

    return NextResponse.json({
      test: {
        id: Number(test.id),
        subjectId: Number(test.subject_id),
        subjectName: test.name_id,
        nameEn: test.name_en,
        nameId: test.name_id,
        score: Number(test.score ?? 0),
        mastery: Number(test.mastery_level ?? 0),
        startedAt: test.started_at,
        endedAt: test.ended_at,
        total: Number(test.total_questions ?? 0),
        correct: Number(test.correct_count ?? 0),
        maxStreak: Number(test.streak_max ?? 0),
        durationSeconds: Number(test.duration_seconds ?? 0),
      },
      answers: answerRows.map((a) => ({
        id: Number(a.id),
        bankQuestionId: a.bank_question_id == null ? null : Number(a.bank_question_id),
        text: a.question_text,
        options: parseJsonField(a.options_json) ?? [],
        correctAnswer: a.correct_answer ?? '',
        studentAnswer: a.student_answer ?? '',
        isCorrect: !!a.is_correct,
        scoreGained: Number(a.score_gained ?? 0),
        difficulty: Number(a.difficulty ?? 0),
        bloomsTaxonomy: a.blooms_taxonomy ?? '',
        questionType: a.question_type ?? 'multiple_choice',
        chartType: a.chart_type,
        chartData: parseJsonField(a.chart_data),
        illustrationUrl: a.illustration_url,
        hints: parseJsonField(a.hints_json) ?? [],
        explanation: a.explanation ?? '',
        subTopic: a.sub_topic,
        answeredAt: a.answered_at,
      })),
    });
  } catch (err) {
    console.error('[api/history/[testId]] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
