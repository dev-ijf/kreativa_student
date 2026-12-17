import { NextRequest, NextResponse, after } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { poolCacheKey, answerCacheKey, QUESTIONS_PER_SESSION } from '@/lib/quiz/cache';
import type { QAnswerEntry } from '@/lib/quiz/cache';
import { fetchQuestionPool } from '@/lib/quiz/pool';
import { fetchActiveClass } from '@/lib/quiz/student-class';
import { fetchPracticeOptions, parseStage, sameStageSql, stageOf, testGradeSql } from '@/lib/quiz/stage';

const SESSION_TTL_SEC = 7200;
const CACHE_TTL_SEC = 3600; // 1h

interface MasteryRow {
  mastery_level: number | null;
}

interface InsertedTestRow {
  id: number;
}

async function warmQuestionPool(subjectId: number, levelGradeId: number): Promise<void> {
  const pKey = poolCacheKey(subjectId, levelGradeId);
  const aKey = answerCacheKey(subjectId, levelGradeId);
  const rows = await fetchQuestionPool(subjectId, levelGradeId);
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
}

/** Loads the no-repeat list, so the first question already respects it. */
async function warmAnsweredSet(studentId: number, subjectId: number): Promise<void> {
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
}

export interface QuizSessionState {
  sessionId: number;
  studentId: number;
  subjectId: number;
  classId: number | null;
  academicYearId: number | null;
  levelGradeId: number | null;
  /** Practised class minus the student's class, when they practise another stage. For the score only. */
  scoreGradeOffset?: number;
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

    const cls = await fetchActiveClass(studentId);
    if (cls?.level_grade_id == null) {
      return NextResponse.json(
        { error: 'Kelas siswa belum terpasang', code: 'NO_GRADE' },
        { status: 400 }
      );
    }
    // Without a stage the student practises their own. The subject list sends a stage only for another school level.
    const myStage = stageOf(cls.grade_number);
    const stage = parseStage(body.stage) ?? myStage;
    const isOtherStage = stage !== myStage;
    const options = await fetchPracticeOptions(cls);
    const practice = [...options.own, ...options.others].find(
      (o) => o.subjectId === subjectId && o.stage === stage
    );
    if (!practice) {
      return NextResponse.json(
        { error: 'Tidak ada soal untuk kelas ini', code: 'NO_QUESTIONS' },
        { status: 404 }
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
      if (forceNew || active.answeredCount >= active.totalLimit || active.answeredCount === 0 || active.levelGradeId !== practice.levelGradeId) {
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

    const [masteryRows, pong] = await Promise.all([
      query<MasteryRow>(
        `SELECT t.mastery_level
         FROM academic_adaptive_tests t
         WHERE t.student_id = $1 AND t.subject_id = $2 AND t.ended_at IS NOT NULL
           AND t.total_questions > 0
           AND ${isOtherStage ? `${testGradeSql('t')} IS NOT NULL AND ` : ''}${sameStageSql('t', '$3')}
         ORDER BY t.ended_at DESC LIMIT 1`,
        [studentId, subjectId, practice.stage]
      ),
      redis.ping(),
    ]);
    // The session lives only in Redis. When Redis is not configured the client returns null.
    if (!pong) {
      console.error('[quiz/session/start] Redis is not configured, so the session cannot be stored');
      return NextResponse.json(
        { error: 'Latihan belum bisa dimulai. Coba lagi nanti.', code: 'SESSION_STORE_UNAVAILABLE' },
        { status: 503 }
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
        [studentId, subjectId, startTheta, cls.class_id, cls.academic_year_id, practice.levelGradeId]
      ),
      query<{ grade_band: string }>(
        `SELECT name AS grade_band FROM core_level_grades WHERE id = $1`,
        [practice.levelGradeId]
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
      levelGradeId: practice.levelGradeId,
      // A lower stage earns fewer points. A higher one earns the normal points, so that
      // picking it is not a shortcut up the leaderboard.
      scoreGradeOffset:
        isOtherStage && cls.grade_number != null
          ? Math.min(0, practice.gradeNumber - Number(cls.grade_number))
          : 0,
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

    await Promise.all([
      redis.setex(key, SESSION_TTL_SEC, JSON.stringify(newSession)),
      warmAnsweredSet(studentId, subjectId),
    ]);

    // After response: warm Redis question pool + quiz_sessions backup
    after(async () => {
      await Promise.allSettled([
        warmQuestionPool(subjectId, newSession.levelGradeId!),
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
