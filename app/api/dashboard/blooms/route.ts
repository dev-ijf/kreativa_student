import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

interface BloomRow {
  blooms_taxonomy: string;
  total: number;
  correct: number;
}

const BLOOM_KEYS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];

function bloomKey(blooms: string | null | undefined): string | null {
  if (!blooms) return null;
  const m = blooms.match(/C[1-6]/i);
  return m ? m[0].toUpperCase() : null;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const studentId = Number(session.user.studentId);
    const { searchParams } = new URL(req.url);
    const subjectIdStr = searchParams.get('subjectId');
    const subjectId = subjectIdStr ? parseInt(subjectIdStr, 10) : null;

    let rows: BloomRow[];
    if (subjectId && !Number.isNaN(subjectId)) {
      rows = await query<BloomRow>(
        `SELECT
           q.blooms_taxonomy,
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE q.is_correct = TRUE)::int AS correct
         FROM academic_adaptive_questions q
         JOIN academic_adaptive_tests t ON t.id = q.adaptive_test_id
         WHERE t.student_id = $1 AND q.subject_id = $2 AND q.blooms_taxonomy IS NOT NULL
         GROUP BY q.blooms_taxonomy
         LIMIT 100`,
        [studentId, subjectId]
      );
    } else {
      rows = await query<BloomRow>(
        `SELECT
           q.blooms_taxonomy,
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE q.is_correct = TRUE)::int AS correct
         FROM academic_adaptive_questions q
         JOIN academic_adaptive_tests t ON t.id = q.adaptive_test_id
         WHERE t.student_id = $1 AND q.blooms_taxonomy IS NOT NULL
         GROUP BY q.blooms_taxonomy
         LIMIT 100`,
        [studentId]
      );
    }

    const blooms: Record<string, number> = {};
    for (const k of BLOOM_KEYS) blooms[k] = 0;
    const tally = new Map<string, { total: number; correct: number }>();
    for (const r of rows) {
      const key = bloomKey(r.blooms_taxonomy);
      if (!key) continue;
      const prev = tally.get(key) ?? { total: 0, correct: 0 };
      prev.total += Number(r.total);
      prev.correct += Number(r.correct);
      tally.set(key, prev);
    }
    for (const k of BLOOM_KEYS) {
      const v = tally.get(k);
      blooms[k] = v && v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0;
    }

    return NextResponse.json({ blooms });
  } catch (err) {
    console.error('[dashboard/blooms] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
