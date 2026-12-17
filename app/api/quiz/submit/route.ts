import { NextRequest, NextResponse, after } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { updateAbility } from '@/lib/irt/engine';
import { calculateScore, MAX_TIME_SEC, timeLeftFromElapsed } from '@/lib/scoring/calculator';
import type { QAnswerEntry } from '@/lib/quiz/cache';
import { evaluateMultipleChoice } from '@/lib/quiz/answer-match';

export const runtime = 'edge';

const SESSION_TTL_SEC = 7200;

interface QuizSessionState {
  sessionId: number;
  studentId: number;
  subjectId: number;
  classId: number | null;
  academicYearId: number | null;
  levelGradeId: number | null;
  gradeBand: string;
  theta: number;
  startTheta: number;
  streak: number;
  maxStreak: number;
  score: number;
  correctCount: number;
  answeredCount: number;
  totalLimit: number;
  startedAt: number;
  questionsAnswered: number[];
  reviews?: ReviewItem[];
}

interface ReviewItem {
  n: number;
  questionText: string;
  studentAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  bloomsTaxonomy: string;
  similar: boolean;
}

interface BankFullRow {
  id: number;
  subject_id: number;
  grade_band: string;
  difficulty: number;
  question_text: string;
  options_json: unknown;
  correct_answer: string;
  explanation: string;
  blooms_taxonomy: string;
  hints_json: unknown;
  question_type: string;
  chart_type: string | null;
  chart_data: unknown;
  illustration_url: string | null;
  sub_topic: string | null;
}

function sessionKey(studentId: number, subjectId: number) {
  return `session:${studentId}:${subjectId}`;
}

function evaluateAnswer(
  questionType: string,
  expected: string | null | undefined,
  given: string | null | undefined,
  options?: string[]
): boolean {
  if (expected == null || given == null) return false;
  const e = String(expected).trim();
  const g = String(given).trim();
  if (!e || !g) return false;

  if (questionType === 'short_answer') return e.toLowerCase() === g.toLowerCase();
  if (questionType === 'true_false') return e.toLowerCase() === g.toLowerCase();

  if (options && options.length > 0) {
    return evaluateMultipleChoice(e, g, options);
  }

  return e.toLowerCase() === g.toLowerCase();
}

function parseOptions(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((o) => String(o));
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((o: unknown) => String(o));
    } catch { /* ignore */ }
  }
  return [];
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json(
        { error: 'Unauthorized', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }
    const studentId = Number(session.user.studentId);

    const body = await req.json().catch(() => ({}));
    const subjectId = Number(body.subjectId);
    const questionId = Number(body.questionId);
    const answer = typeof body.answer === 'string' ? body.answer : '';
    const timeTakenSec = Math.max(0, Math.min(MAX_TIME_SEC, Number(body.timeTaken ?? MAX_TIME_SEC)));
    const timedOut = body.timedOut === true || answer.length === 0;
    const isSimilar = body.similar === true;

    if (!subjectId || !questionId) {
      return NextResponse.json(
        { error: 'Missing parameters', code: 'INVALID_INPUT' },
        { status: 400 }
      );
    }

    const key = sessionKey(studentId, subjectId);
    const raw = await redis.get(key);
    if (!raw) {
      return NextResponse.json(
        { error: 'Session not found', code: 'SESSION_EXPIRED' },
        { status: 404 }
      );
    }
    const sess: QuizSessionState =
      typeof raw === 'string' ? JSON.parse(raw) : (raw as QuizSessionState);

    if (sess.questionsAnswered.includes(questionId)) {
      return NextResponse.json(
        { error: 'Question already submitted', code: 'ALREADY_SUBMITTED' },
        { status: 400 }
      );
    }

    // --- Try Redis answer cache (warmed by quiz/next) ---
    let bankEntry: QAnswerEntry | null = null;
    try {
      const qaRaw = await redis.get(`qa:${sess.sessionId}:${questionId}`);
      if (qaRaw) {
        bankEntry = (typeof qaRaw === 'string' ? JSON.parse(qaRaw) : qaRaw) as QAnswerEntry;
      }
    } catch {
      // cache miss — fall through to DB
    }

    // --- Fall back to DB if cache miss ---
    let bankFull: BankFullRow | null = null;
    if (!bankEntry) {
      const bankRows = await query<BankFullRow>(
        `SELECT id, subject_id, grade_band, difficulty, question_text, options_json,
                correct_answer, explanation, blooms_taxonomy, hints_json,
                question_type, chart_type, chart_data, illustration_url, sub_topic
         FROM academic_adaptive_questions_bank
         WHERE id = $1 AND subject_id = $2 AND is_approved = TRUE
         LIMIT 1`,
        [questionId, subjectId]
      );
      bankFull = bankRows[0] ?? null;
      if (!bankFull) {
        return NextResponse.json(
          { error: 'Question not found', code: 'NOT_FOUND' },
          { status: 404 }
        );
      }
    }

    // Unify into a single source — bankEntry (cache hit) or bankFull (DB fallback).
    // Never chain ?? on nullable fields: if bankEntry.chart_type is null, ?? would
    // fall through to bankFull which is null when cache was hit → TypeError.
    const src = bankEntry ?? bankFull!;

    const correctAnswer = src.correct_answer;
    const explanation = src.explanation;
    const gradeBand = src.grade_band;
    const bankSubjectId = Number(src.subject_id);
    const questionType = src.question_type;
    const optionsRaw = src.options_json;
    const difficulty = Number(src.difficulty);
    const hintsRaw = src.hints_json;
    const questionText = src.question_text;
    const bloomsTaxonomy = src.blooms_taxonomy;
    const chartType = src.chart_type ?? null;
    const chartDataRaw = src.chart_data;
    const illustrationUrl = src.illustration_url ?? null;
    const subTopic = src.sub_topic ?? null;

    const options = parseOptions(optionsRaw);
    const isCorrect = !timedOut && evaluateAnswer(questionType, correctAnswer, answer, options);
    const newStreak = isCorrect ? sess.streak + 1 : 0;
    const timeLeft = timeLeftFromElapsed(timeTakenSec);
    const score = calculateScore({ isCorrect, difficulty, timeLeftSec: timeLeft, streak: newStreak });
    const newTheta = updateAbility(sess.theta, isCorrect, difficulty);

    sess.streak = newStreak;
    sess.maxStreak = Math.max(sess.maxStreak, newStreak);
    sess.theta = newTheta;
    sess.score += score;
    if (!isSimilar) {
      if (isCorrect) sess.correctCount += 1;
      sess.answeredCount += 1;
    }
    sess.questionsAnswered.push(questionId);
    const studentAnswerText = (() => {
      // An option such as "3" is the answer itself, not index 3
      if (questionType === 'multiple_choice' && options.length > 0 && !options.includes(answer)) {
        const idx = parseInt(answer, 10);
        if (!Number.isNaN(idx) && idx >= 0 && idx < options.length) return options[idx];
      }
      return answer;
    })();
    // The review shows text only, so drop images before shortening
    const clip = (raw: string) => {
      const s = raw.replace(/<img\b[^>]*>/gi, '').trim();
      return s.length > 400 ? `${s.slice(0, 397)}...` : s;
    };
    if (!sess.reviews) sess.reviews = [];
    sess.reviews.push({
      n: sess.answeredCount,
      questionText: clip(questionText),
      studentAnswer: clip(String(studentAnswerText ?? '')),
      correctAnswer: clip(String(correctAnswer ?? '')),
      isCorrect,
      bloomsTaxonomy: String(bloomsTaxonomy ?? ''),
      similar: isSimilar,
    });

    // Critical path: update Redis session — user waits only for this
    await redis.setex(key, SESSION_TTL_SEC, JSON.stringify(sess));

    // Snapshot values needed in the after() callback
    const snapSubjectId = bankSubjectId;
    const snapGradeBand = gradeBand;
    const snapDifficulty = difficulty;
    const snapQuestionText = questionText;
    const snapOptionsJson = typeof optionsRaw === 'string' ? optionsRaw : JSON.stringify(optionsRaw ?? []);
    const snapCorrectAnswer = correctAnswer;
    const snapExplanation = explanation;
    const snapBloomsTaxonomy = bloomsTaxonomy;
    const snapHintsJson = typeof hintsRaw === 'string' ? hintsRaw : JSON.stringify(hintsRaw ?? []);
    const snapQuestionType = questionType;
    const snapChartType = chartType;
    const snapChartData = typeof chartDataRaw === 'string' ? chartDataRaw : JSON.stringify(chartDataRaw ?? null);
    const snapIllustrationUrl = illustrationUrl;
    const snapSubTopic = subTopic;
    const snapTimeTakenMs = Math.round(timeTakenSec * 1000);
    const snapSessionId = sess.sessionId;

    // Fire-and-forget: persist to DB after response is sent
    after(async () => {
      await Promise.allSettled([
        query(
          `INSERT INTO academic_adaptive_questions
             (subject_id, grade_band, difficulty, question_text, options_json,
              correct_answer, explanation, adaptive_test_id, student_answer,
              bank_question_id, sub_topic, blooms_taxonomy, hints_json,
              question_type, chart_type, chart_data, illustration_url,
              is_correct, time_spent_ms, score_gained, answered_at)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12, $13::jsonb,
                   $14, $15, $16::jsonb, $17, $18, $19, $20, NOW())`,
          [
            snapSubjectId,
            snapGradeBand,
            snapDifficulty,
            snapQuestionText,
            snapOptionsJson,
            snapCorrectAnswer,
            snapExplanation,
            snapSessionId,
            studentAnswerText,
            questionId,
            snapSubTopic,
            snapBloomsTaxonomy,
            snapHintsJson,
            snapQuestionType,
            snapChartType,
            snapChartData,
            snapIllustrationUrl,
            isCorrect,
            snapTimeTakenMs,
            score,
          ]
        ),
        isCorrect
          ? query(
              `INSERT INTO student_correct_answers
                 (student_id, bank_question_id, subject_id, grade_band, answered_at)
               VALUES ($1, $2, $3, $4, NOW())
               ON CONFLICT (student_id, bank_question_id) DO NOTHING`,
              [studentId, questionId, snapSubjectId, snapGradeBand]
            ).then(() =>
              redis
                .sadd(`answered:${studentId}:${subjectId}`, String(questionId))
                .then(() => redis.expire(`answered:${studentId}:${subjectId}`, 86400))
                .catch(() => {/* best-effort */})
            )
          : Promise.resolve(),
      ]);
    });

    return NextResponse.json({
      isCorrect,
      score,
      streak: newStreak,
      theta: newTheta,
      explanation,
      hints: typeof hintsRaw === 'string' ? safeParse(hintsRaw) : hintsRaw,
      correctAnswer,
      done: sess.answeredCount >= sess.totalLimit,
      progress: {
        current: sess.answeredCount,
        total: sess.totalLimit,
        theta: sess.theta,
      },
    });
  } catch (err) {
    console.error('[quiz/submit] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}

function safeParse(s: string): unknown {
  try { return JSON.parse(s); } catch { return s; }
}
