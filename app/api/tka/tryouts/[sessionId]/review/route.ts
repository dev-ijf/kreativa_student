import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;
  const { sessionId } = await params;

  // Verify session belongs to this student and is submitted
  const sessRows = await query<{
    student_id: number;
    submitted_at: string | null;
    score_pct: string | null;
    stars: number;
    correct_items: number;
    total_items: number;
  }>(
    `SELECT student_id, submitted_at, score_pct::text, stars, correct_items, total_items
     FROM tka_sessions WHERE id = $1`,
    [sessionId]
  );
  if (sessRows.length === 0) return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  if (sessRows[0].student_id !== studentId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  if (!sessRows[0].submitted_at) return NextResponse.json({ error: 'Session not submitted yet' }, { status: 403 });

  // Load responses joined with item data (including correct answer)
  const rows = await query<{
    item_id: string;
    sort_order: number;
    stem_html: string;
    options_json: unknown;
    answer_json: unknown;
    steps_json: unknown;
    item_type: string;
    student_answer: unknown;
    is_correct: boolean | null;
    points: string | null;
  }>(
    `SELECT
       r.item_id::text, r.sort_order,
       i.stem_html, i.options_json, i.answer_json, i.steps_json, i.item_type,
       r.answer_json AS student_answer,
       r.is_correct, r.points::text
     FROM tka_responses r
     JOIN tka_items i ON i.id = r.item_id
     WHERE r.session_id = $1
     ORDER BY r.sort_order`,
    [sessionId]
  );

  const sess = sessRows[0];

  return NextResponse.json({
    sessionId,
    scorePct: sess.score_pct !== null ? parseFloat(sess.score_pct) : null,
    stars: sess.stars,
    correctItems: sess.correct_items,
    totalItems: sess.total_items,
    items: rows.map((r) => ({
      itemId: r.item_id,
      sortOrder: r.sort_order,
      itemType: r.item_type,
      stemHtml: r.stem_html,
      options: Array.isArray(r.options_json)
        ? (r.options_json as { key: string; text_html: string }[]).map((o) => ({
            key: o.key,
            textHtml: o.text_html,
          }))
        : [],
      correctAnswer: r.answer_json,
      steps: Array.isArray(r.steps_json) ? r.steps_json : [],
      studentAnswer: r.student_answer,
      isCorrect: r.is_correct,
      points: r.points !== null ? parseFloat(r.points) : null,
    })),
  });
}
