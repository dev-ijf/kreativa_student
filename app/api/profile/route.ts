import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

interface StudentRow {
  id: number;
  full_name: string;
  nis: string | null;
  program: string | null;
  curriculum: string | null;
  email: string | null;
}

interface ClassRow {
  class_name: string | null;
  level_grade_id: number | null;
  level_name: string | null;
}

interface SubjectStatRow {
  subject_id: number;
  name_en: string;
  name_id: string;
  mastery: number | null;
}

interface StatsRow {
  total_tests: number | null;
  total_score: number | null;
  total_q_answered: number | null;
  best_streak: number | null;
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

    const studentRows = await query<StudentRow>(
      `SELECT s.id, s.full_name, s.nis, s.program, s.curriculum, u.email
       FROM core_students s
       JOIN core_users u ON s.user_id = u.id
       WHERE s.id = $1
       LIMIT 1`,
      [studentId]
    );
    const student = studentRows[0];
    if (!student) {
      return NextResponse.json(
        { error: 'Student not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    const classRows = await query<ClassRow>(
      `SELECT c.name AS class_name, h.level_grade_id, g.name AS level_name
       FROM core_student_class_histories h
       LEFT JOIN core_classes c ON h.class_id = c.id
       LEFT JOIN core_level_grades g ON g.id = h.level_grade_id
       WHERE h.student_id = $1 AND h.status = 'active'
       ORDER BY h.id DESC
       LIMIT 1`,
      [studentId]
    );
    const className = classRows[0]?.class_name ?? null;
    const levelName = classRows[0]?.level_name ?? null;

    const subjectRows = await query<SubjectStatRow>(
      `SELECT
         sub.id AS subject_id,
         sub.name_en,
         COALESCE(sub.name_id, sub.name_en) AS name_id,
         (
           SELECT t.mastery_level
           FROM academic_adaptive_tests t
           WHERE t.student_id = $1 AND t.subject_id = sub.id AND t.ended_at IS NOT NULL
           ORDER BY t.ended_at DESC
           LIMIT 1
         ) AS mastery
       FROM academic_subjects sub
       ORDER BY sub.id ASC
       LIMIT 50`,
      [studentId]
    );

    const statsRows = await query<StatsRow>(
      `SELECT
         COUNT(t.id) FILTER (WHERE t.ended_at IS NOT NULL) AS total_tests,
         COALESCE(SUM(t.score), 0) AS total_score,
         (
           SELECT COUNT(*)::int
           FROM student_correct_answers sca
           WHERE sca.student_id = $1
         ) AS total_q_answered,
         COALESCE(MAX(t.streak_max), 0) AS best_streak
       FROM academic_adaptive_tests t
       WHERE t.student_id = $1`,
      [studentId]
    );
    const sRow = statsRows[0] ?? {
      total_tests: 0,
      total_score: 0,
      total_q_answered: 0,
      best_streak: 0,
    };
    const totalTests = Number(sRow.total_tests ?? 0);
    const totalScore = Number(sRow.total_score ?? 0);
    const avgScore = totalTests > 0 ? Math.round(totalScore / totalTests) : 0;

    const subjects = subjectRows.map((r) => {
      const mastery = Number(r.mastery ?? 0);
      return {
        id: Number(r.subject_id),
        name: r.name_id,
        nameEn: r.name_en,
        nameId: r.name_id,
        mastery,
        theta: mastery,
      };
    });
    const subjectsWithData = subjects.filter((s) => s.mastery > 0);
    const ovr =
      subjectsWithData.length > 0
        ? Math.round(
            (subjectsWithData.reduce((acc, s) => acc + s.mastery, 0) /
              subjectsWithData.length) *
              100
          )
        : 0;

    return NextResponse.json({
      student: {
        id: Number(student.id),
        name: student.full_name,
        nis: student.nis ?? '',
        program: student.program ?? '',
        curriculum: student.curriculum ?? '',
        email: student.email ?? '',
        className,
        levelName,
      },
      subjects,
      stats: {
        totalTests,
        totalScore,
        totalQAnswered: Number(sRow.total_q_answered ?? 0),
        bestStreak: Number(sRow.best_streak ?? 0),
        avgScore,
        ovr,
      },
    });
  } catch (err) {
    console.error('[api/profile] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
