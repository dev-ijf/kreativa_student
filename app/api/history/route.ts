import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { stageOf, testGradeSql } from '@/lib/quiz/stage';
import { fetchActiveClass } from '@/lib/quiz/student-class';

interface HistoryRow {
  id: number;
  subject_id: number;
  name_en: string;
  name_id: string;
  score: number | null;
  mastery_level: number | null;
  ended_at: string | null;
  started_at: string | null;
  total_questions: number | null;
  correct_count: number | null;
  grade: number | null;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json(
        { error: 'Unauthorized', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }
    const studentId = Number(session.user.studentId);

    const { searchParams } = new URL(req.url);
    const rawLimit = parseInt(searchParams.get('limit') ?? '20');
    const rawOffset = parseInt(searchParams.get('offset') ?? '0');
    if (Number.isNaN(rawLimit) || Number.isNaN(rawOffset)) {
      return NextResponse.json({ error: 'Invalid pagination params', code: 'INVALID_INPUT' }, { status: 400 });
    }
    const limit = Math.max(1, Math.min(rawLimit, 100));
    const offset = Math.max(0, rawOffset);

    const [me, rows] = await Promise.all([fetchActiveClass(studentId), query<HistoryRow>(
      `SELECT
         t.id,
         t.subject_id,
         sub.name_en,
         COALESCE(sub.name_id, sub.name_en) AS name_id,
         t.score,
         t.mastery_level,
         t.ended_at,
         t.started_at,
         t.total_questions,
         t.correct_count,
         ${testGradeSql('t')} AS grade
       FROM academic_adaptive_tests t
       JOIN academic_subjects sub ON sub.id = t.subject_id
       WHERE t.student_id = $1 AND t.ended_at IS NOT NULL AND t.total_questions > 0
       ORDER BY t.ended_at DESC
       LIMIT $2 OFFSET $3`,
      [studentId, limit, offset]
    )]);
    const myStage = stageOf(me?.grade_number);

    return NextResponse.json({
      history: rows.map((r) => ({
        id: Number(r.id),
        subjectId: Number(r.subject_id),
        subjectName: r.name_id,
        nameEn: r.name_en,
        nameId: r.name_id,
        score: Number(r.score ?? 0),
        mastery: Number(r.mastery_level ?? 0),
        endedAt: r.ended_at,
        startedAt: r.started_at,
        total: Number(r.total_questions ?? 0),
        correct: Number(r.correct_count ?? 0),
        // Set only for practice from another school stage
        otherGrade: r.grade != null && myStage && stageOf(Number(r.grade)) !== myStage ? Number(r.grade) : null,
      })),
    });
  } catch (err) {
    console.error('[api/history] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
