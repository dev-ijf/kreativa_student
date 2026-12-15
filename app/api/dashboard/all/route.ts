import { NextRequest, NextResponse } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';

const BLOOM_KEYS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];
const DAY_LABELS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WEEKS = 5;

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
    const { searchParams } = new URL(req.url);
    const days = Math.max(1, Math.min(parseInt(searchParams.get('days') ?? '7'), 30));

    // Run all queries in parallel — one TCP connection, one auth check
    const [
      subjectRows,
      recentRows,
      bloomRows,
      statsRows,
      activityRows,
      trendRows,
      historyRows,
      leaderboardRows,
    ] = await Promise.all([
      // --- Subjects ---
      query<{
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
             SELECT t.mastery_level FROM academic_adaptive_tests t
             WHERE t.student_id = $1 AND t.subject_id = sub.id AND t.ended_at IS NOT NULL
             ORDER BY t.ended_at DESC LIMIT 1
           ) AS latest_mastery
         FROM academic_subjects sub
         ORDER BY sub.id ASC LIMIT 50`,
        [studentId]
      ),
      // --- Recent tests per subject (last 3) ---
      query<{
        subject_id: number;
        name_en: string;
        name_id: string;
        mastery_level: number | null;
        test_id: number | null;
        test_score: number | null;
        test_completed_at: string | null;
      }>(
        `SELECT subject_id, name_en, name_id, mastery_level, test_id, test_score, test_completed_at
         FROM (
           SELECT t.subject_id, sub.name_en,
                  COALESCE(sub.name_id, sub.name_en) AS name_id,
                  t.mastery_level, t.id AS test_id, t.score AS test_score,
                  t.ended_at AS test_completed_at,
                  ROW_NUMBER() OVER (PARTITION BY t.subject_id ORDER BY t.ended_at DESC) AS rn
           FROM academic_adaptive_tests t
           JOIN academic_subjects sub ON sub.id = t.subject_id
           WHERE t.student_id = $1 AND t.ended_at IS NOT NULL
         ) ranked WHERE rn <= 3 ORDER BY subject_id ASC, test_completed_at DESC LIMIT 200`,
        [studentId]
      ),
      // --- Bloom's breakdown ---
      query<{ subject_id: number; blooms_taxonomy: string; total: number; correct: number }>(
        `SELECT q.subject_id, q.blooms_taxonomy,
                COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE q.is_correct = TRUE)::int AS correct
         FROM academic_adaptive_questions q
         JOIN academic_adaptive_tests t ON t.id = q.adaptive_test_id
         WHERE t.student_id = $1 AND q.blooms_taxonomy IS NOT NULL
         GROUP BY q.subject_id, q.blooms_taxonomy LIMIT 1000`,
        [studentId]
      ),
      // --- Dashboard stats ---
      query<{
        total_tests: number | null;
        total_score: number | null;
        total_q_answered: number | null;
        week_score: number | null;
        best_streak: number | null;
        ovr: number | null;
      }>(
        `WITH stats AS (
           SELECT
             COUNT(t.id) FILTER (WHERE t.ended_at IS NOT NULL) AS total_tests,
             COALESCE(SUM(t.score), 0) AS total_score,
             (SELECT COUNT(*)::int FROM student_correct_answers sca WHERE sca.student_id = $1) AS total_q_answered,
             COALESCE(SUM(t.score) FILTER (WHERE t.ended_at >= NOW() - INTERVAL '7 days'), 0) AS week_score,
             COALESCE(MAX(t.streak_max), 0) AS best_streak
           FROM academic_adaptive_tests t WHERE t.student_id = $1
         ),
         ovr_cte AS (
           SELECT ROUND(AVG(mastery_level) * 100)::int AS ovr
           FROM (
             SELECT DISTINCT ON (subject_id) mastery_level
             FROM academic_adaptive_tests
             WHERE student_id = $1 AND ended_at IS NOT NULL
             ORDER BY subject_id, ended_at DESC
           ) latest
         )
         SELECT s.total_tests, s.total_score, s.total_q_answered,
                s.week_score, s.best_streak, o.ovr
         FROM stats s, ovr_cte o`,
        [studentId]
      ),
      // --- Activity chart ---
      query<{ day_index: number; day_label: string; score: number | null; total_questions: number | null }>(
        `SELECT
           EXTRACT(DOW FROM gs.dt)::int AS day_index,
           TO_CHAR(gs.dt, 'Dy') AS day_label,
           COALESCE(SUM(t.score), 0) AS score,
           COALESCE(SUM(t.total_questions), 0) AS total_questions
         FROM generate_series(
           (NOW() AT TIME ZONE 'Asia/Jakarta')::date - ($2::int - 1),
           (NOW() AT TIME ZONE 'Asia/Jakarta')::date,
           INTERVAL '1 day'
         ) gs(dt)
         LEFT JOIN academic_adaptive_tests t
           ON t.student_id = $1 AND t.ended_at IS NOT NULL
          AND (t.ended_at AT TIME ZONE 'Asia/Jakarta')::date = gs.dt::date
         GROUP BY gs.dt ORDER BY gs.dt ASC`,
        [studentId, days]
      ),
      // --- Trend (5 weeks) ---
      query<{ subject_id: number; name_en: string; name_id: string; week_index: number; mastery: number | null }>(
        `WITH weeks AS (
           SELECT gs.idx AS week_index,
                  DATE_TRUNC('week', NOW() - (($1::int - 1 - gs.idx) || ' weeks')::interval) AS wk_start
           FROM generate_series(0, $1::int - 1) gs(idx)
         ),
         per_subject_week AS (
           SELECT t.subject_id, sub.name_en,
                  COALESCE(sub.name_id, sub.name_en) AS name_id,
                  w.week_index,
                  (SELECT t2.mastery_level FROM academic_adaptive_tests t2
                   WHERE t2.student_id = $2 AND t2.subject_id = t.subject_id
                     AND t2.ended_at IS NOT NULL
                     AND t2.ended_at >= w.wk_start AND t2.ended_at < w.wk_start + INTERVAL '7 days'
                   ORDER BY t2.ended_at DESC LIMIT 1) AS mastery
           FROM weeks w
           CROSS JOIN academic_adaptive_tests t
           JOIN academic_subjects sub ON sub.id = t.subject_id
           WHERE t.student_id = $2 AND t.ended_at IS NOT NULL
           GROUP BY t.subject_id, sub.name_en, sub.name_id, w.week_index, w.wk_start
         )
         SELECT subject_id, name_en, name_id, week_index, mastery
         FROM per_subject_week ORDER BY subject_id, week_index`,
        [WEEKS, studentId]
      ),
      // --- History (last 4) ---
      query<{
        id: number;
        subject_id: number;
        name_en: string;
        name_id: string;
        score: number | null;
        mastery_level: number | null;
        ended_at: string | null;
        total_questions: number | null;
        correct_count: number | null;
      }>(
        `SELECT t.id, t.subject_id, sub.name_en,
                COALESCE(sub.name_id, sub.name_en) AS name_id,
                t.score, t.mastery_level, t.ended_at,
                t.total_questions, t.correct_count
         FROM academic_adaptive_tests t
         JOIN academic_subjects sub ON sub.id = t.subject_id
         WHERE t.student_id = $1 AND t.ended_at IS NOT NULL
         ORDER BY t.ended_at DESC LIMIT 4`,
        [studentId]
      ),
      // --- Leaderboard (top 3) ---
      query<{ id: number; full_name: string; total_score: number | null }>(
        `SELECT s.id, s.full_name, COALESCE(SUM(t.score), 0) AS total_score
         FROM core_students s
         LEFT JOIN academic_adaptive_tests t ON t.student_id = s.id AND t.ended_at IS NOT NULL
         WHERE s.enrollment_status = 'active'
         GROUP BY s.id, s.full_name
         HAVING COALESCE(SUM(t.score), 0) > 0
         ORDER BY total_score DESC LIMIT 3`,
        []
      ),
    ]);

    // --- Build subjects ---
    const recentBySubject = new Map<number, { date: string; score: number; mastery: number }[]>();
    for (const r of recentRows) {
      const list = recentBySubject.get(Number(r.subject_id)) ?? [];
      list.push({ date: r.test_completed_at ?? '', score: Number(r.test_score ?? 0), mastery: Number(r.mastery_level ?? 0) });
      recentBySubject.set(Number(r.subject_id), list);
    }

    const bloomTotals = new Map<number, Map<string, { total: number; correct: number }>>();
    for (const r of bloomRows) {
      const sId = Number(r.subject_id);
      const key = bloomKey(r.blooms_taxonomy);
      if (!key) continue;
      const inner = bloomTotals.get(sId) ?? new Map<string, { total: number; correct: number }>();
      const prev = inner.get(key) ?? { total: 0, correct: 0 };
      prev.total += Number(r.total);
      prev.correct += Number(r.correct);
      inner.set(key, prev);
      bloomTotals.set(sId, inner);
    }
    const bloomsBySubject = new Map<number, Record<string, number>>();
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
        id: sId, name: s.name_id, nameEn: s.name_en, nameId: s.name_id,
        mastery, theta: mastery,
        recentTests: recentBySubject.get(sId) ?? [],
        blooms: bloomsBySubject.get(sId) ?? emptyBlooms(),
      };
    });

    // --- Build stats ---
    const sr = statsRows[0] ?? { total_tests: 0, total_score: 0, total_q_answered: 0, week_score: 0, best_streak: 0, ovr: 0 };
    const totalTests = Number(sr.total_tests ?? 0);
    const totalScore = Number(sr.total_score ?? 0);
    const stats = {
      totalTests,
      totalScore,
      totalQAnswered: Number(sr.total_q_answered ?? 0),
      weekScore: Number(sr.week_score ?? 0),
      avgScore: totalTests > 0 ? Math.round(totalScore / totalTests) : 0,
      bestStreak: Number(sr.best_streak ?? 0),
      ovr: Number(sr.ovr ?? 0),
    };

    // --- Build activity ---
    const activity = activityRows.map((r) => ({
      day: DAY_LABELS_ID[Number(r.day_index) % 7],
      score: Number(r.score ?? 0),
      questions: Number(r.total_questions ?? 0),
    }));

    // --- Build trend ---
    const bySubject = new Map<number, { nameEn: string; nameId: string; series: (number | null)[] }>();
    for (const r of trendRows) {
      const sId = Number(r.subject_id);
      const entry = bySubject.get(sId) ?? { nameEn: r.name_en, nameId: r.name_id, series: Array.from({ length: WEEKS }, () => null) };
      const idx = Number(r.week_index);
      if (idx >= 0 && idx < WEEKS) entry.series[idx] = r.mastery == null ? null : Number(r.mastery);
      bySubject.set(sId, entry);
    }
    const trend = Array.from(bySubject.entries()).map(([subjectId, v]) => {
      const filled: number[] = [];
      let last = 0;
      for (const x of v.series) { if (x == null) filled.push(last); else { last = x; filled.push(x); } }
      return { subjectId, subjectName: v.nameId, nameEn: v.nameEn, nameId: v.nameId, points: filled };
    });

    // --- Build history ---
    const history = historyRows.map((r) => ({
      id: Number(r.id), subjectId: Number(r.subject_id),
      subjectName: r.name_id, nameEn: r.name_en, nameId: r.name_id,
      score: Number(r.score ?? 0), mastery: Number(r.mastery_level ?? 0),
      endedAt: r.ended_at, total: Number(r.total_questions ?? 0), correct: Number(r.correct_count ?? 0),
    }));

    // --- Build leaderboard ---
    const leaderboard = leaderboardRows.map((r, idx) => ({
      rank: idx + 1, studentId: Number(r.id), name: r.full_name,
      score: Number(r.total_score ?? 0), isCurrentUser: Number(r.id) === studentId,
    }));
    let myRank = leaderboard.find((r) => r.isCurrentUser) ?? null;
    if (!myRank) {
      const rankRows = await query<{ rank: number; total_score: number | null }>(
        `WITH rankings AS (
           SELECT s.id, COALESCE(SUM(t.score), 0) AS total_score,
                  ROW_NUMBER() OVER (ORDER BY COALESCE(SUM(t.score), 0) DESC) AS rn
           FROM core_students s
           LEFT JOIN academic_adaptive_tests t ON t.student_id = s.id AND t.ended_at IS NOT NULL
           WHERE s.enrollment_status = 'active'
           GROUP BY s.id
         ) SELECT rn AS rank, total_score FROM rankings WHERE id = $1`,
        [studentId]
      );
      const r = rankRows[0];
      if (r) {
        myRank = {
          rank: Number(r.rank), studentId,
          name: session.user.fullName || 'You',
          score: Number(r.total_score ?? 0), isCurrentUser: true,
        };
      }
    }

    return NextResponse.json({
      subjects: { subjects },
      stats,
      activity: { activity },
      trend: { trend, weeks: WEEKS },
      history: { history },
      leaderboard: { leaderboard, myRank },
    });
  } catch (err) {
    console.error('[dashboard/all] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
