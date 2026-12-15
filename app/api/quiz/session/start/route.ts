import { NextRequest, NextResponse, after } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { poolCacheKey, answerCacheKey, QUESTIONS_PER_SESSION } from '@/lib/quiz/cache';
import type { QAnswerEntry } from '@/lib/quiz/cache';
import { sameGradeIdsSql } from '@/lib/quiz/grade-match';

const SESSION_TTL_SEC = 7200;
const CACHE_TTL_SEC = 3600; // 1h

interface ClassHistoryRow {
  class_id: number | null;
  level_grade_id: number | null;
  academic_year_id: number | null;
}

interface MasteryRow {
  mastery_level: number | null;
}

interface InsertedTestRow {
  id: number;
}

interface FullBankRow {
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

async function warmRedisCache(
  subjectId: number,
  levelGradeId: number | null,
  studentId: number
): Promise<void> {
  const pKey = poolCacheKey(subjectId, levelGradeId);
  const aKey = answerCacheKey(subjectId, levelGradeId);

  const fetchRows = async (): Promise<FullBankRow[]> => {
    if (levelGradeId == null) return [];
    return query<FullBankRow>(
      `SELECT id, question_text, options_json, difficulty, blooms_taxonomy,
              hints_json, question_type, chart_type, chart_data,
              illustration_url, sub_topic, correct_answer, explanation,
              grade_band, subject_id
       FROM academic_adaptive_questions_bank
       WHERE subject_id = $1 AND is_approved = TRUE
         AND level_grade_id IN (${sameGradeIdsSql('$2')})
       LIMIT 300`,
      [subjectId, levelGradeId]
    );
  };

  const warmPool = async () => {
    await redis.del(pKey);
    await redis.del(aKey);

    const rows = await fetchRows();
    const pool = rows.map((r) => ({
      id: Number(r.id),
      question_text: r.question_text,
      options_json: r.options_json,
      difficulty: Number(r.difficulty),
      blooms_taxonomy: r.blooms_taxonomy,
      hints_json: r.hints_json,
      question_type: r.question_type,
      chart_type: r.chart_type,
      chart_data: r.chart_data,
      illustration_url: r.illustration_url,
      sub_topic: r.sub_topic,
    }));
    const answerMap: Record<string, QAnswerEntry> = {};
    for (const r of rows) {
      answerMap[String(r.id)] = {
        correct_answer: r.correct_answer,
        explanation: r.explanation,
        grade_band: r.grade_band,
        subject_id: Number(r.subject_id),
        question_type: r.question_type,
        options_json: r.options_json,
        question_text: r.question_text,
        blooms_taxonomy: r.blooms_taxonomy,
        hints_json: r.hints_json,
        difficulty: Number(r.difficulty),
        chart_type: r.chart_type,
        chart_data: r.chart_data,
        illustration_url: r.illustration_url,
        sub_topic: r.sub_topic,
      };
    }
    await Promise.all([
      redis.setex(pKey, CACHE_TTL_SEC, JSON.stringify(pool)),
      redis.setex(aKey, CACHE_TTL_SEC, JSON.stringify(answerMap)),
    ]);
  };

  const warmAnswered = async () => {
    const answeredKey = `answered:${studentId}:${subjectId}`;
    const ids = await query<{ bank_question_id: number }>(
      `SELECT bank_question_id FROM student_correct_answers
       WHERE student_id = $1 AND subject_id = $2 LIMIT 5000`,
      [studentId, subjectId]
    );
    if (ids.length > 0) {
      const [first, ...rest] = ids.map((r) => String(r.bank_question_id));
      await redis.sadd(answeredKey, first, ...rest);
      await redis.expire(answeredKey, 86400);
    }
  };

  await Promise.allSettled([warmPool(), warmAnswered()]);
}

export interface QuizSessionState {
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
}

function sessionKey(studentId: number, subjectId: number) {
  return `session:${studentId}:${subjectId}`;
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
    if (!subjectId || Number.isNaN(subjectId)) {
      return NextResponse.json(
        { error: 'Subject ID is required', code: 'INVALID_INPUT' },
        { status: 400 }
      );
    }

    const key = sessionKey(studentId, subjectId);
    const forceNew = body.forceNew === true;
    const existingRaw = await redis.get(key);
    if (existingRaw) {
      const active =
        typeof existingRaw === 'string'
          ? (JSON.parse(existingRaw) as QuizSessionState)
          : (existingRaw as QuizSessionState);
      if (forceNew || active.answeredCount >= active.totalLimit || active.answeredCount === 0 || active.levelGradeId == null) {
        await redis.del(key);
        if (active.sessionId && active.answeredCount < active.totalLimit) {
          await query(
            `UPDATE academic_adaptive_tests
               SET ended_at = COALESCE(ended_at, NOW()),
                   total_questions = $1,
                   correct_count = $2,
                   score = $3,
                   mastery_level = $4
             WHERE id = $5 AND student_id = $6 AND ended_at IS NULL`,
            [
              active.answeredCount,
              active.correctCount,
              active.score,
              active.theta,
              active.sessionId,
              studentId,
            ]
          ).catch(() => {/* leftover test row is optional */});
        }
      } else {
        return NextResponse.json({ session: active, resumed: true });
      }
    }

    // Parallel: class history + prior mastery
    const [classRows, masteryRows] = await Promise.all([
      query<ClassHistoryRow>(
        `SELECT class_id, level_grade_id, academic_year_id
         FROM core_student_class_histories
         WHERE student_id = $1 AND status = 'active'
         ORDER BY id DESC LIMIT 1`,
        [studentId]
      ),
      query<MasteryRow>(
        `SELECT mastery_level
         FROM academic_adaptive_tests
         WHERE student_id = $1 AND subject_id = $2 AND ended_at IS NOT NULL
         ORDER BY ended_at DESC LIMIT 1`,
        [studentId, subjectId]
      ),
    ]);
    const cls = classRows[0] ?? { class_id: null, level_grade_id: null, academic_year_id: null };
    if (cls.level_grade_id == null) {
      return NextResponse.json(
        { error: 'Kelas siswa belum terpasang', code: 'NO_GRADE' },
        { status: 400 }
      );
    }
    const startTheta = Number(masteryRows[0]?.mastery_level ?? 0);

    await query(
      `UPDATE academic_adaptive_tests
         SET ended_at = NOW()
       WHERE student_id = $1 AND subject_id = $2 AND ended_at IS NULL`,
      [studentId, subjectId]
    ).catch(() => {/* older open rows should not block a new session */});

    // Parallel: insert test record + look up grade_band
    const [inserted, bandRows] = await Promise.all([
      query<InsertedTestRow>(
        `INSERT INTO academic_adaptive_tests
           (student_id, subject_id, score, mastery_level,
            class_id, academic_year_id, level_grade_id,
            started_at, total_questions, correct_count, streak_max)
         VALUES ($1, $2, 0, $3, $4, $5, $6, NOW(), 0, 0, 0)
         RETURNING id`,
        [studentId, subjectId, startTheta, cls.class_id, cls.academic_year_id, cls.level_grade_id]
      ),
      query<{ grade_band: string }>(
        `SELECT name AS grade_band FROM core_level_grades WHERE id = $1`,
        [cls.level_grade_id]
      ),
    ]);

    const sessionId = Number(inserted[0]?.id);
    const gradeBand = (bandRows as { grade_band: string }[])[0]?.grade_band ?? '';

    const newSession: QuizSessionState = {
      sessionId,
      studentId,
      subjectId,
      classId: cls.class_id,
      academicYearId: cls.academic_year_id,
      levelGradeId: cls.level_grade_id,
      gradeBand,
      theta: startTheta,
      startTheta,
      streak: 0,
      maxStreak: 0,
      score: 0,
      correctCount: 0,
      answeredCount: 0,
      totalLimit: QUESTIONS_PER_SESSION,
      startedAt: Date.now(),
      questionsAnswered: [],
    };

    await redis.setex(key, SESSION_TTL_SEC, JSON.stringify(newSession));

    // After response: warm Redis question pool + answered set + quiz_sessions backup
    after(async () => {
      await Promise.allSettled([
        warmRedisCache(subjectId, cls.level_grade_id, studentId),
        query(
          `INSERT INTO quiz_sessions (student_id, subject_id, grade_band, current_ability, status)
           VALUES ($1, $2, $3, $4, 'active')`,
          [studentId, subjectId, gradeBand, startTheta]
        ).catch((e) =>
          console.warn('[quiz/session/start] quiz_sessions insert failed (table may not exist):', e)
        ),
      ]);
    });

    return NextResponse.json({ session: newSession, resumed: false });
  } catch (err) {
    console.error('[quiz/session/start] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
