import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { applyPermutation, canonicalAnswer } from '@/lib/tka/answers';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ scheduleId: string }> }
) {
  const session = await getAppSession(req);
  if (!session?.user?.studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const studentId = session.user.studentId;
  const { scheduleId: sessionId } = await params;

  // Verify session belongs to this student and is submitted
  const sessRows = await query<{
    student_id: number;
    submitted_at: string | null;
    score_pct: string | null;
    stars: number;
    correct_items: number;
    total_items: number;
    client_meta: { perms?: Record<string, number[]> } | null;
  }>(
    `SELECT student_id, submitted_at, score_pct::text, stars, correct_items, total_items, client_meta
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
    legacy_key: string | null;
    student_answer: unknown;
    is_correct: boolean | null;
    points: string | null;
  }>(
    `SELECT
       r.item_id::text, r.sort_order,
       i.stem_html, i.options_json, i.answer_json, i.steps_json, i.item_type, i.legacy_key,
       r.answer_json AS student_answer,
       r.is_correct, r.points::text
     FROM tka_responses r
     JOIN tka_items i ON i.id = r.item_id
     WHERE r.session_id = $1
     ORDER BY r.sort_order`,
    [sessionId]
  );

  const sess = sessRows[0];
  // Sessions of the general Try Out store how each item's options were shuffled for this student
  const perms = sess.client_meta?.perms ?? {};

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
      code: r.legacy_key,
      stemHtml: r.stem_html,
      options: (() => {
        const raw = applyPermutation(Array.isArray(r.options_json) ? (r.options_json as unknown[]) : [], perms[r.item_id]);
        if (!Array.isArray(raw) || raw.length === 0) return [];
        const KEYS = ['A','B','C','D','E','F'];
        const first = raw[0];
        // Plain string array: ["5","7","6","4"]
        if (typeof first === 'string' || typeof first === 'number') {
          return (raw as (string|number)[]).map((v, i) => ({
            key: KEYS[i] || String(i + 1),
            textHtml: String(v),
          }));
        }
        // Object array: [{key, text_html}, ...]
        return (raw as Record<string, unknown>[]).map((o, i) => ({
          key: (o.key as string) || (o.label as string) || KEYS[i] || String(i + 1),
          textHtml: (o.text_html as string) || (o.text as string) || (o.value as string) || (o.content as string) || '',
        }));
      })(),
      correctAnswer: canonicalAnswer(r.item_type, r.answer_json, perms[r.item_id]),
      steps: Array.isArray(r.steps_json) ? r.steps_json : [],
      studentAnswer: r.student_answer,
      isCorrect: r.is_correct,
      points: r.points !== null ? parseFloat(r.points) : null,
    })),
  });
}
