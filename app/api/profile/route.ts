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

interface EnrollmentRow {
  enrollment_id: number;
  program_id: number;
  subject_name_en: string | null;
  subject_name_id: string | null;
  xp_total: number;
}

interface TopicRow {
  avg_accuracy: string | null;
}

interface StatsRow {
  total_sessions: string;
  total_answered: string;
  avg_score: string | null;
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

    // Same active enrollment as /api/tka/me and /api/tka/mastery
    const enrollmentRows = await query<EnrollmentRow>(
      `SELECT e.id AS enrollment_id, e.program_id, e.xp_total,
              sub.name_en AS subject_name_en, sub.name_id AS subject_name_id
       FROM tka_enrollments e
       JOIN tka_programs p ON p.id = e.program_id
       LEFT JOIN academic_subjects sub ON sub.id = p.subject_id
       WHERE e.student_id = $1 AND e.status = 'active'
       ORDER BY e.created_at DESC
       LIMIT 1`,
      [studentId]
    );
    const enrollment = enrollmentRows[0] ?? null;

    const [topicRows, statsRows] = enrollment
      ? await Promise.all([
          query<TopicRow>(
            `SELECT AVG(m.window_accuracy) AS avg_accuracy
             FROM tka_skill_groups sg
             JOIN tka_skills sk ON sk.skill_group_id = sg.id
             LEFT JOIN tka_mastery m ON m.skill_id = sk.id AND m.enrollment_id = $1
             WHERE sg.program_id = $2
               AND sg.code IS DISTINCT FROM 'BELUM_DIPETAKAN'
             GROUP BY sg.id`,
            [enrollment.enrollment_id, enrollment.program_id]
          ),
          query<StatsRow>(
            `SELECT COUNT(id) AS total_sessions,
                    COALESCE(SUM(answered_items), 0) AS total_answered,
                    AVG(score_pct) AS avg_score
             FROM tka_sessions
             WHERE enrollment_id = $1 AND status = 'submitted'`,
            [enrollment.enrollment_id]
          ),
        ])
      : [[], []];

    // Average of the practised topics, same as the dashboard; null before the first practice
    const practised = topicRows.flatMap((r) => (r.avg_accuracy !== null ? [Number(r.avg_accuracy)] : []));
    const ovr =
      practised.length > 0
        ? Math.round((practised.reduce((sum, a) => sum + a, 0) / practised.length) * 100)
        : null;
    const stats = statsRows[0];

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
      subject: enrollment
        ? {
            nameEn: (enrollment.subject_name_en ?? enrollment.subject_name_id ?? '').trim(),
            nameId: (enrollment.subject_name_id ?? enrollment.subject_name_en ?? '').trim(),
          }
        : null,
      stats: {
        totalSessions: Number(stats?.total_sessions ?? 0),
        totalAnswered: Number(stats?.total_answered ?? 0),
        avgScore: stats?.avg_score != null ? Math.round(Number(stats.avg_score)) : null,
        xp: Number(enrollment?.xp_total ?? 0),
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
