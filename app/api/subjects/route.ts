import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { sameGradeIdsSql } from '@/lib/quiz/grade-match';

const SUBJECTS_CACHE_TTL = 300; // 5 minutes

interface SubjectStatRow {
  subject_id: number;
  name_en: string;
  name_id: string;
  mastery_level: number | null;
  test_id: number | null;
  test_score: number | null;
  test_completed_at: string | null;
}

interface BloomRow {
  subject_id: number;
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

function emptyBlooms(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of BLOOM_KEYS) out[k] = 0;
  return out;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const studentId = Number(session.user.studentId);

    // Try Redis cache first
    const cacheKey = `cache:subjects:${studentId}`;
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        const data = typeof cached === 'string' ? JSON.parse(cached) : cached;
        return NextResponse.json(data);
      }
    } catch {
      // cache miss — fall through
    }

    const classRows = await query<{ level_grade_id: number | null }>(
      `SELECT level_grade_id
       FROM core_student_class_histories
       WHERE student_id = $1 AND status = 'active'
       ORDER BY id DESC LIMIT 1`,
      [studentId]
    );
    const levelGradeId = classRows[0]?.level_grade_id ?? null;
    if (levelGradeId == null) return NextResponse.json({ subjects: [], hasClass: false });

    // 1. Subjects that have questions for the student's class + latest mastery_level per subject for this student.
    const subjectRows = await query<{
      subject_id: number;
      name_en: string;
      name_id: string;
      latest_mastery: number | null;
    }>(
      `SELECT
         sub.id AS subject_id,
         sub.name_en,
         COALESCE(sub.name_id, sub.name_en) AS name_id,
         (
           SELECT t.mastery_level
           FROM academic_adaptive_tests t
           WHERE t.student_id = $1
             AND t.subject_id = sub.id
             AND t.ended_at IS NOT NULL
           ORDER BY t.ended_at DESC
           LIMIT 1
         ) AS latest_mastery
       FROM academic_subjects sub
       WHERE EXISTS (
         SELECT 1 FROM academic_adaptive_questions_bank b
         WHERE b.subject_id = sub.id AND b.is_approved = TRUE
           AND b.level_grade_id IN (${sameGradeIdsSql('$2')})
       )
       ORDER BY sub.id ASC
       LIMIT 50`,
      [studentId, levelGradeId]
    );

    // 2. Last 3 completed tests per subject (window).
    const recentRows = await query<SubjectStatRow>(
      `SELECT subject_id, name_en, name_id, mastery_level, test_id, test_score, test_completed_at
       FROM (
         SELECT
           t.subject_id,
           sub.name_en,
           COALESCE(sub.name_id, sub.name_en) AS name_id,
           t.mastery_level,
           t.id AS test_id,
           t.score AS test_score,
           t.ended_at AS test_completed_at,
           ROW_NUMBER() OVER (PARTITION BY t.subject_id ORDER BY t.ended_at DESC) AS rn
         FROM academic_adaptive_tests t
         JOIN academic_subjects sub ON sub.id = t.subject_id
         WHERE t.student_id = $1 AND t.ended_at IS NOT NULL AND t.total_questions > 0
       ) ranked
       WHERE rn <= 3
       ORDER BY subject_id ASC, test_completed_at DESC
       LIMIT 200`,
      [studentId]
    );

    // 3. Bloom's aggregation per subject from question snapshots.
    const bloomRows = await query<BloomRow>(
      `SELECT
         q.subject_id,
         q.blooms_taxonomy,
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE q.is_correct = TRUE)::int AS correct
       FROM academic_adaptive_questions q
       JOIN academic_adaptive_tests t ON t.id = q.adaptive_test_id
       WHERE t.student_id = $1 AND q.blooms_taxonomy IS NOT NULL
       GROUP BY q.subject_id, q.blooms_taxonomy
       LIMIT 1000`,
      [studentId]
    );

    const recentBySubject = new Map<number, { date: string; score: number; mastery: number }[]>();
    for (const r of recentRows) {
      const list = recentBySubject.get(Number(r.subject_id)) || [];
      list.push({
        date: r.test_completed_at ?? '',
        score: Number(r.test_score ?? 0),
        mastery: Number(r.mastery_level ?? 0),
      });
      recentBySubject.set(Number(r.subject_id), list);
    }

    const bloomsBySubject = new Map<number, Record<string, number>>();
    const bloomTotals = new Map<number, Map<string, { total: number; correct: number }>>();
    for (const r of bloomRows) {
      const sId = Number(r.subject_id);
      const key = bloomKey(r.blooms_taxonomy);
      if (!key) continue;
      const inner =
        bloomTotals.get(sId) ?? new Map<string, { total: number; correct: number }>();
      const prev = inner.get(key) ?? { total: 0, correct: 0 };
      prev.total += Number(r.total);
      prev.correct += Number(r.correct);
      inner.set(key, prev);
      bloomTotals.set(sId, inner);
    }
    for (const [sId, inner] of bloomTotals.entries()) {
      const out = emptyBlooms();
      for (const k of BLOOM_KEYS) {
        const v = inner.get(k);
        out[k] = v && v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0;
      }
      bloomsBySubject.set(sId, out);
    }

    const subjects = subjectRows.map((s) => {
      const sId = Number(s.subject_id);
      const mastery = Number(s.latest_mastery ?? 0);
      return {
        id: sId,
        name: s.name_id,
        nameEn: s.name_en,
        nameId: s.name_id,
        mastery,
        theta: mastery,
        recentTests: recentBySubject.get(sId) ?? [],
        blooms: bloomsBySubject.get(sId) ?? emptyBlooms(),
      };
    });

    const response = { subjects, hasClass: true };
    // Cache for 5 minutes
    redis.setex(cacheKey, SUBJECTS_CACHE_TTL, JSON.stringify(response)).catch(() => {/* best-effort */});
    return NextResponse.json(response);
  } catch (err) {
    console.error('[api/subjects] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
