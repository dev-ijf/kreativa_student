import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { fetchPracticeOptions, stageOf, testGradeSql, type PracticeOption } from '@/lib/quiz/stage';
import { fetchActiveClass } from '@/lib/quiz/student-class';

const SUBJECTS_CACHE_TTL = 300; // 5 minutes

interface TestRow {
  subject_id: number;
  grade: number | null;
  mastery_level: number | null;
  score: number | null;
  ended_at: string | null;
  total_questions: number | null;
}

interface BloomRow {
  subject_id: number;
  grade: number | null;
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

    const me = await fetchActiveClass(studentId);
    if (me?.level_grade_id == null) return NextResponse.json({ subjects: [], others: [], hasClass: false });
    const myStage = stageOf(me.grade_number);

    const [options, nameRows, testRows, bloomRows] = await Promise.all([
      fetchPracticeOptions(me),
      query<{ id: number; name_en: string; name_id: string }>(
        `SELECT id, name_en, COALESCE(name_id, name_en) AS name_id FROM academic_subjects`
      ),
      // Latest tests per subject and class. Each school stage has its own mastery.
      query<TestRow>(
        `SELECT subject_id, grade, mastery_level, score, ended_at, total_questions
         FROM (
           SELECT g.*, ROW_NUMBER() OVER (PARTITION BY subject_id, grade ORDER BY ended_at DESC) AS rn
           FROM (
             SELECT t.subject_id, t.mastery_level, t.score, t.ended_at, t.total_questions,
                    ${testGradeSql('t')} AS grade
             FROM academic_adaptive_tests t
             WHERE t.student_id = $1 AND t.ended_at IS NOT NULL AND t.total_questions > 0
           ) g
         ) ranked
         WHERE rn <= 3
         ORDER BY ended_at DESC`,
        [studentId]
      ),
      query<BloomRow>(
        `SELECT subject_id, grade, blooms_taxonomy,
                COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE is_correct = TRUE)::int AS correct
         FROM (
           SELECT q.subject_id, q.blooms_taxonomy, q.is_correct, ${testGradeSql('t')} AS grade
           FROM academic_adaptive_questions q
           JOIN academic_adaptive_tests t ON t.id = q.adaptive_test_id
           WHERE t.student_id = $1 AND q.blooms_taxonomy IS NOT NULL
         ) answers
         GROUP BY subject_id, grade, blooms_taxonomy
         LIMIT 1000`,
        [studentId]
      ),
    ]);

    const names = new Map(nameRows.map((n) => [Number(n.id), n]));
    // Tests without a class number count for the student's own stage
    const belongsTo = (row: { subject_id: number; grade: number | null }, o: PracticeOption) =>
      Number(row.subject_id) === o.subjectId &&
      (stageOf(row.grade == null ? null : Number(row.grade)) ?? myStage) === o.stage;

    const toSubject = (o: PracticeOption) => {
      const name = names.get(o.subjectId);
      const tests = testRows.filter((r) => belongsTo(r, o));
      const mastery = Number(tests[0]?.mastery_level ?? 0);

      const totals: Record<string, { total: number; correct: number }> = {};
      for (const r of bloomRows) {
        const key = belongsTo(r, o) ? bloomKey(r.blooms_taxonomy) : null;
        if (!key) continue;
        totals[key] ??= { total: 0, correct: 0 };
        totals[key].total += Number(r.total);
        totals[key].correct += Number(r.correct);
      }
      const blooms = emptyBlooms();
      for (const k of Object.keys(totals)) {
        blooms[k] = Math.round((totals[k].correct / totals[k].total) * 100);
      }

      return {
        id: o.subjectId,
        name: name?.name_id ?? '',
        nameEn: name?.name_en,
        nameId: name?.name_id,
        stage: o.stage,
        // Set only when the questions are not from the student's own class
        otherGrade: o.gradeNumber === Number(me.grade_number) ? null : o.gradeNumber,
        langs: o.langs,
        mastery,
        theta: mastery,
        recentTests: tests.slice(0, 3).map((r) => ({
          date: r.ended_at ?? '',
          score: Number(r.score ?? 0),
          mastery: Number(r.mastery_level ?? 0),
        })),
        blooms,
      };
    };

    const response = {
      subjects: options.own.map(toSubject),
      others: options.others.map(toSubject),
      hasClass: true,
    };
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
