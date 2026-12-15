import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { formatItemForClient, type TkaItemRaw } from '@/lib/tka/core';
import { TKA_SESSION_KEY, TKA_SESSION_TTL } from '@/lib/tka/redis-keys';
import { randomUUID } from 'crypto';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ setId: string }> }
) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;
  const { setId } = await params;
  const setIdInt = parseInt(setId, 10);
  if (isNaN(setIdInt)) return NextResponse.json({ error: 'Invalid setId' }, { status: 400 });

  // Get enrollment + practice set info
  const enrRows = await query<{ enrollment_id: number; run_id: number; program_id: number }>(
    `SELECT e.id AS enrollment_id, e.run_id, e.program_id
     FROM tka_enrollments e
     WHERE e.student_id = $1 AND e.status = 'active'
     ORDER BY e.created_at DESC LIMIT 1`,
    [studentId]
  );
  if (enrRows.length === 0) return NextResponse.json({ error: 'Not enrolled' }, { status: 403 });
  const { enrollment_id } = enrRows[0];

  const setRows = await query<{ week_id: number; name: string }>(
    `SELECT week_id, name FROM tka_practice_sets WHERE id = $1 AND status = 'published'`,
    [setIdInt]
  );
  if (setRows.length === 0) return NextResponse.json({ error: 'Set not found' }, { status: 404 });

  // Load items for set
  const items = await query<TkaItemRaw>(
    `SELECT
       i.id, i.item_type, i.stem_html, i.figure_svg, i.figure_url,
       i.options_json, i.answer_json, i.steps_json, i.cognitive_level,
       i.skill_id, i.est_seconds, i.passage_id
     FROM tka_practice_set_items psi
     JOIN tka_items i ON i.id = psi.item_id
     WHERE psi.practice_set_id = $1 AND i.status = 'approved'
     ORDER BY psi.sort_order`,
    [setIdInt]
  );

  if (items.length === 0) return NextResponse.json({ error: 'No items in set' }, { status: 400 });

  // Create session in DB
  const weekId = setRows[0].week_id;
  const sessionId = randomUUID();
  await query(
    `INSERT INTO tka_sessions
       (id, enrollment_id, student_id, program_id, mode, feedback_mode, practice_set_id, week_id, total_items, is_official)
     VALUES ($1, $2, $3, $4, 'practice', 'immediate', $5, $6, $7, false)`,
    [sessionId, enrollment_id, studentId, enrRows[0].program_id, setIdInt, weekId, items.length]
  );

  // Store session state in Redis
  const sessionState = {
    sessionId,
    enrollmentId: enrollment_id,
    studentId,
    programId: enrRows[0].program_id,
    setId: setIdInt,
    mode: 'practice',
    // Store full items (with answer) in Redis for server-side grading
    items: items.map((item) => ({
      ...formatItemForClient(item),
      _answerJson: item.answer_json,  // server-side only
      _stepsJson: item.steps_json,
    })),
    answered: {} as Record<string, { answer: unknown; isCorrect: boolean; points: number }>,
    score: 0,
    maxPoints: items.length,
    streak: 0,
    maxStreak: 0,
    startedAt: Date.now(),
  };

  await redis.setex(TKA_SESSION_KEY(sessionId), TKA_SESSION_TTL, JSON.stringify(sessionState));

  // Return client-safe items (no answer_json)
  return NextResponse.json({
    sessionId,
    setName: setRows[0].name,
    items: items.map(formatItemForClient),
    totalItems: items.length,
  });
}
