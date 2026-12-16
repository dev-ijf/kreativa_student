import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;

  const enrRows = await query<{ enrollment_id: number; program_id: number }>(
    `SELECT e.id AS enrollment_id, e.program_id
     FROM tka_enrollments e
     WHERE e.student_id = $1 AND e.status = 'active'
     ORDER BY e.created_at DESC LIMIT 1`,
    [studentId]
  );
  if (enrRows.length === 0) return NextResponse.json({ enrolled: false, groups: [] });

  const { enrollment_id, program_id } = enrRows[0];

  const groups = await query<{
    group_id: number;
    group_name: string;
    sort_order: number;
    total_skills: string;
    kuasai: string;
    cakap: string;
    berkembang: string;
    belum: string;
    avg_accuracy: string | null;
  }>(
    `SELECT
       sg.id AS group_id,
       sg.name AS group_name,
       sg.sort_order,
       COUNT(sk.id) AS total_skills,
       COUNT(CASE WHEN m.level = 'kuasai' THEN 1 END) AS kuasai,
       COUNT(CASE WHEN m.level = 'cakap' THEN 1 END) AS cakap,
       COUNT(CASE WHEN m.level = 'berkembang' THEN 1 END) AS berkembang,
       COUNT(CASE WHEN m.level = 'belum' OR m.level IS NULL THEN 1 END) AS belum,
       AVG(m.window_accuracy) AS avg_accuracy
     FROM tka_skill_groups sg
     JOIN tka_skills sk ON sk.skill_group_id = sg.id
     LEFT JOIN tka_mastery m ON m.skill_id = sk.id AND m.enrollment_id = $1
     WHERE sg.program_id = $2
       AND sg.code IS DISTINCT FROM 'BELUM_DIPETAKAN'
     GROUP BY sg.id, sg.name, sg.sort_order
     ORDER BY sg.sort_order`,
    [enrollment_id, program_id]
  );

  return NextResponse.json({
    enrolled: true,
    groups: groups.map((g) => ({
      groupId: g.group_id,
      name: g.group_name,
      sortOrder: g.sort_order,
      totalSkills: Number(g.total_skills),
      kuasai: Number(g.kuasai),
      cakap: Number(g.cakap),
      berkembang: Number(g.berkembang),
      belum: Number(g.belum),
      avgAccuracy: g.avg_accuracy !== null ? parseFloat(g.avg_accuracy) : null,
    })),
  });
}
