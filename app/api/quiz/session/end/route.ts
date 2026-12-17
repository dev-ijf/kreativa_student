import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';

interface QuizSessionState {
  sessionId: number;
  studentId: number;
  subjectId: number;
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
  reviews?: {
    n: number;
    questionText: string;
    studentAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    bloomsTaxonomy?: string;
    similar?: boolean;
  }[];
}

interface NameRow {
  full_name: string;
}

interface CumulativeRow {
  cumulative_score: number | null;
  subject_score: number | null;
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
    const raw = await redis.get(key);
    if (!raw) {
      return NextResponse.json(
        { error: 'Session not found or already completed', code: 'SESSION_EXPIRED' },
        { status: 404 }
      );
    }
    const sess: QuizSessionState =
      typeof raw === 'string' ? JSON.parse(raw) : (raw as QuizSessionState);

    const durationSec = Math.max(0, Math.round((Date.now() - sess.startedAt) / 1000));

    await query(
      `UPDATE academic_adaptive_tests
         SET score = $1,
             mastery_level = $2,
             ended_at = NOW(),
             duration_seconds = $3,
             total_questions = $4,
             correct_count = $5,
             streak_max = $6
       WHERE id = $7 AND student_id = $8`,
      [
        sess.score,
        sess.theta,
        durationSec,
        sess.answeredCount,
        sess.correctCount,
        sess.maxStreak,
        sess.sessionId,
        studentId,
      ]
    );

    // Refresh leaderboard ZSETs in Redis (best-effort).
    try {
      const nameRows = await query<NameRow>(
        `SELECT full_name FROM core_students WHERE id = $1 LIMIT 1`,
        [studentId]
      );
      const studentName = nameRows[0]?.full_name || session.user.fullName || 'Student';

      const cumulativeRows = await query<CumulativeRow>(
        `SELECT COALESCE(SUM(score), 0) AS cumulative_score,
                COALESCE(SUM(score) FILTER (WHERE subject_id = $2), 0) AS subject_score
         FROM academic_adaptive_tests
         WHERE student_id = $1 AND ended_at IS NOT NULL`,
        [studentId, subjectId]
      );
      const cumulativeScore = Number(cumulativeRows[0]?.cumulative_score ?? sess.score);

      const member = `${studentId}:${studentName}`;
      await redis.zadd('leaderboard:global:alltime', {
        score: cumulativeScore,
        member,
      });
      await redis.zadd(`leaderboard:${subjectId}:alltime`, {
        score: Number(cumulativeRows[0]?.subject_score ?? sess.score),
        member,
      });
    } catch (e) {
      console.warn('[quiz/session/end] leaderboard refresh failed', e);
    }

    // The subject list holds the old mastery
    await redis.del(key, `cache:subjects:${studentId}`);

    // Update quiz_sessions durability backup (best-effort)
    try {
      await query(
        `UPDATE quiz_sessions
           SET ended_at = NOW(),
               current_ability = $1,
               questions_done = $2,
               correct_count = $3,
               total_score = $4,
               streak_current = 0,
               streak_max = $5,
               question_ids_shown = $6::bigint[],
               status = 'completed'
         WHERE id = (
           SELECT id FROM quiz_sessions
           WHERE student_id = $7 AND subject_id = $8 AND status = 'active' AND ended_at IS NULL
           ORDER BY started_at DESC
           LIMIT 1
         )`,
        [
          sess.theta,
          sess.answeredCount,
          sess.correctCount,
          sess.score,
          sess.maxStreak,
          `{${sess.questionsAnswered.join(',')}}`,
          studentId,
          subjectId,
        ]
      );
    } catch (e) {
      console.warn('[quiz/session/end] quiz_sessions update failed:', e);
    }

    const startMastery = Math.round((sess.startTheta ?? 0) * 100);
    const endMastery = Math.round((sess.theta ?? 0) * 100);

    return NextResponse.json({
      sessionId: sess.sessionId,
      totalScore: sess.score,
      correctCount: sess.correctCount,
      totalQuestions: sess.answeredCount,
      maxStreak: sess.maxStreak,
      masteryStart: startMastery,
      masteryEnd: endMastery,
      theta: sess.theta,
      reviews: sess.reviews ?? [],
    });
  } catch (err) {
    console.error('[quiz/session/end] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
