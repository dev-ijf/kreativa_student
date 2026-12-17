import { NextRequest, NextResponse, after } from 'next/server';
import { getAppSession } from '@/lib/auth-session';
import { redis } from '@/lib/redis';
import {
  chooseGradeDirection,
  crossGradeTarget,
  selectNextQuestion,
  selectRandomInBand,
  type GradeDirection,
  type GradeMoveState,
} from '@/lib/irt/engine';
import { mcOptionMatches } from '@/lib/quiz/answer-match';
import { poolCacheKey, answerCacheKey, neighbourCacheKey } from '@/lib/quiz/cache';
import { fetchNeighbourPool, fetchQuestionPool, type BankRow, type NeighbourRow } from '@/lib/quiz/pool';
import type { QAnswerEntry } from '@/lib/quiz/cache';

export const runtime = 'edge';

interface QuizSessionStateLite {
  sessionId: number;
  studentId: number;
  subjectId: number;
  levelGradeId: number | null;
  theta: number;
  streak: number;
  wrongRun?: number;
  lastGradeOffset?: number;
  answeredCount: number;
  totalLimit: number;
  questionsAnswered: number[];
}

interface PoolEntry {
  id: number;
  question_text: string;
  options_json: unknown;
  difficulty: number;
  blooms_taxonomy: string;
  hints_json: unknown;
  question_type: string;
  chart_type: string | null;
  chart_data: unknown;
  illustration_url: string | null;
  sub_topic: string | null;
}

const QA_TTL_SEC = 7200; // matches session TTL
const NEIGHBOUR_TTL_SEC = 3600;

function toAnswerEntry(r: BankRow | undefined): QAnswerEntry | null {
  if (!r) return null;
  return {
    correct_answer: r.correct_answer,
    explanation: r.explanation,
    grade_band: r.grade_band,
    subject_id: Number(r.subject_id),
    question_type: r.question_type,
    options_json: r.options_json,
    question_text: r.question_text,
    blooms_taxonomy: r.blooms_taxonomy,
    hints_json: r.hints_json,
    difficulty: Number(r.difficulty),
    chart_type: r.chart_type,
    chart_data: r.chart_data,
    illustration_url: r.illustration_url,
    sub_topic: r.sub_topic,
  };
}

async function loadNeighbours(
  subjectId: number,
  levelGradeId: number,
  direction: GradeDirection
): Promise<NeighbourRow[]> {
  const key = neighbourCacheKey(subjectId, levelGradeId, direction);
  try {
    const raw = await redis.get(key);
    if (raw) return (typeof raw === 'string' ? JSON.parse(raw) : raw) as NeighbourRow[];
  } catch {
    // cache miss or Redis failure — read from the DB
  }
  const rows = await fetchNeighbourPool(subjectId, levelGradeId, direction);
  after(() => redis.setex(key, NEIGHBOUR_TTL_SEC, JSON.stringify(rows)).catch(() => {/* best-effort */}));
  return rows;
}

const stemOf = (text: string) => text.replace(/<img[^>]*>/gi, '').replace(/\s+/g, ' ').trim();

/** A question from the nearest class that still has one for this student. */
function pickNeighbour(
  rows: NeighbourRow[],
  ownPool: PoolEntry[],
  answered: Set<string>,
  state: GradeMoveState
): NeighbourRow | null {
  // The same question can be stored for two classes, so skip the ones the own class has too.
  const ownStems = new Set(ownPool.map((q) => stemOf(q.question_text)));
  const free = rows.filter((r) => !answered.has(String(r.id)) && !ownStems.has(stemOf(r.question_text)));
  if (free.length === 0) return null;
  const distance = Math.min(...free.map((r) => Math.abs(Number(r.grade_offset))));
  const nearest = free.filter((r) => Math.abs(Number(r.grade_offset)) === distance);
  return selectNextQuestion(nearest, answered, crossGradeTarget(Number(nearest[0].grade_offset), state));
}

function sessionKey(studentId: number, subjectId: number) {
  return `session:${studentId}:${subjectId}`;
}

function asOptionList(v: unknown): string[] {
  const parsed = parseJsonField(v);
  if (!Array.isArray(parsed)) return [];
  return parsed.map((o) => String(o));
}

function shuffleOptions(options: string[]): string[] {
  const next = options.slice();
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = next[i];
    next[i] = next[j];
    next[j] = tmp;
  }
  return next;
}

function isNumericAnswer(correct: string): boolean {
  const cleaned = correct.replace(/\$/g, '').replace(/\s/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(cleaned);
}

function parseJsonField(v: unknown): unknown {
  if (v == null) return null;
  if (typeof v === 'string') {
    try { return JSON.parse(v); } catch { return v; }
  }
  return v;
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
    const { searchParams } = new URL(req.url);
    const subjectId = parseInt(searchParams.get('subjectId') ?? '');
    if (!subjectId || Number.isNaN(subjectId)) {
      return NextResponse.json(
        { error: 'Invalid subject', code: 'INVALID_INPUT' },
        { status: 400 }
      );
    }

    const key = sessionKey(studentId, subjectId);
    const raw = await redis.get(key);
    if (!raw) {
      return NextResponse.json(
        { error: 'Session not found', code: 'SESSION_EXPIRED' },
        { status: 404 }
      );
    }
    const sess: QuizSessionStateLite =
      typeof raw === 'string' ? JSON.parse(raw) : (raw as QuizSessionStateLite);

    if (sess.answeredCount >= sess.totalLimit) {
      return NextResponse.json({ done: true });
    }

    // Build the answered set: union of session-shown ids + globally-correct ids.
    const sessionShown = sess.questionsAnswered.map((id) => String(id));
    let globallyCorrect: string[] = [];
    try {
      const members = (await redis.smembers(`answered:${studentId}:${subjectId}`)) as string[] | null;
      if (Array.isArray(members)) globallyCorrect = members.map((m) => String(m));
    } catch {
      // Redis may be unavailable; fall back to session-only exclusion.
    }
    const answeredSet = new Set<string>([...sessionShown, ...globallyCorrect]);

    // --- Try Redis pool cache ---
    let pool: PoolEntry[] | null = null;
    let answerMap: Record<string, QAnswerEntry> | null = null;
    try {
      const [poolRaw, answerRaw] = await Promise.all([
        redis.get(poolCacheKey(subjectId, sess.levelGradeId)),
        redis.get(answerCacheKey(subjectId, sess.levelGradeId)),
      ]);
      if (poolRaw) {
        pool = (typeof poolRaw === 'string' ? JSON.parse(poolRaw) : poolRaw) as PoolEntry[];
      }
      if (answerRaw) {
        answerMap = (typeof answerRaw === 'string' ? JSON.parse(answerRaw) : answerRaw) as Record<string, QAnswerEntry>;
      }
    } catch {
      // cache miss or Redis failure — fall through to DB
    }

    // --- Fall back to DB if cache miss ---
    let fullRows: BankRow[] | null = null;
    if (!pool) {
      if (sess.levelGradeId == null) {
        return NextResponse.json(
          { error: 'Kelas siswa belum terpasang', code: 'NO_GRADE' },
          { status: 400 }
        );
      }
      fullRows = await fetchQuestionPool(subjectId, sess.levelGradeId);
      pool = fullRows.map((r) => ({
        id: Number(r.id),
        question_text: r.question_text,
        options_json: r.options_json,
        difficulty: Number(r.difficulty),
        blooms_taxonomy: r.blooms_taxonomy,
        hints_json: r.hints_json,
        question_type: r.question_type,
        chart_type: r.chart_type,
        chart_data: r.chart_data,
        illustration_url: r.illustration_url,
        sub_topic: r.sub_topic,
      }));
    }

    const poolMapped = pool.map((q) => ({ id: q.id, difficulty: Number(q.difficulty) }));
    const similarMode = searchParams.get('similar') === '1';

    const EASY_MAX = 0.35;
    let chosen: { id: number; difficulty: number } | null = null;
    let neighbour: NeighbourRow | null = null;
    if (similarMode) {
      const lastId = sess.questionsAnswered[sess.questionsAnswered.length - 1];
      const last = pool.find((p) => Number(p.id) === Number(lastId));
      const topic = last?.sub_topic;
      if (topic) {
        const subset = pool.filter(
          (q) => q.sub_topic === topic && Number(q.id) !== Number(lastId)
        );
        chosen = selectNextQuestion(
          subset.map((q) => ({ id: q.id, difficulty: Number(q.difficulty) })),
          answeredSet,
          sess.theta
        );
      }
      if (!chosen) return NextResponse.json({ similar: false });
    } else {
      // Warm up with an easy question, then follow the student's ability.
      // The first question is always from the student's own class when one is left.
      if (sess.answeredCount === 0) {
        chosen =
          selectRandomInBand(poolMapped, answeredSet, EASY_MAX) ??
          selectNextQuestion(poolMapped, answeredSet, sess.theta);
      }
      if (!chosen && sess.levelGradeId != null && pool.length > 0) {
        const state: GradeMoveState = {
          theta: sess.theta,
          streak: sess.streak,
          wrongRun: sess.wrongRun ?? 0,
          lastGradeOffset: sess.lastGradeOffset ?? 0,
        };
        const direction = chooseGradeDirection(poolMapped, answeredSet, state);
        if (direction) {
          const rows = await loadNeighbours(subjectId, sess.levelGradeId, direction);
          neighbour = pickNeighbour(rows, pool, answeredSet, state);
          chosen = neighbour;
        }
      }
      chosen ??= selectNextQuestion(poolMapped, answeredSet, sess.theta);

      if (!chosen) {
        if (sess.answeredCount > 0) return NextResponse.json({ done: true });
        // Correctly answered questions never come back, so a finished pool ends here.
        return pool.length === 0
          ? NextResponse.json({ error: 'Tidak ada soal untuk kelas ini', code: 'NO_QUESTIONS' }, { status: 404 })
          : NextResponse.json({ error: 'Semua soal sudah kamu jawab benar', code: 'ALL_ANSWERED' }, { status: 404 });
      }
    }

    const full: PoolEntry | undefined =
      neighbour ?? pool.find((p) => Number(p.id) === Number(chosen!.id));
    if (!full) return NextResponse.json({ done: true });

    // Store answer data in Redis for submit route to use (avoids DB lookup on submit)
    const answerEntry: QAnswerEntry | null = neighbour
      ? { ...toAnswerEntry(neighbour)!, grade_offset: Number(neighbour.grade_offset) }
      : answerMap
        ? (answerMap[String(chosen.id)] ?? null)
        : toAnswerEntry(fullRows?.find((row) => Number(row.id) === Number(chosen!.id)));

    const originalOptions = asOptionList(
      answerEntry?.options_json ?? full.options_json
    );
    const servedEntry = answerEntry ? { ...answerEntry } : null;
    const servedOptions =
      servedEntry &&
      full.question_type === 'multiple_choice' &&
      originalOptions.length > 1
        ? shuffleOptions(originalOptions)
        : originalOptions;

    if (servedEntry && servedOptions.length > 0) {
      const keyed = servedEntry.correct_answer;
      const correctTextIdx = originalOptions.findIndex((opt, i) =>
        mcOptionMatches(opt, i, keyed, originalOptions)
      );
      servedEntry.options_json = servedOptions;
      if (correctTextIdx >= 0) {
        servedEntry.correct_answer = originalOptions[correctTextIdx];
      }
    }

    if (servedEntry) {
      // Fire-and-forget: store per-question answer for submit route
      redis
        .setex(`qa:${sess.sessionId}:${Number(chosen.id)}`, QA_TTL_SEC, JSON.stringify(servedEntry))
        .catch(() => {/* best-effort */});
    }

    return NextResponse.json({
      done: false,
      question: {
        id: Number(full.id),
        text: full.question_text,
        options: servedOptions,
        difficulty: Number(full.difficulty),
        bloomsTaxonomy: full.blooms_taxonomy,
        hints: parseJsonField(full.hints_json) ?? [],
        questionType: full.question_type,
        chartType: full.chart_type,
        chartData: parseJsonField(full.chart_data),
        illustrationUrl: full.illustration_url,
        // sub_topic is not sent: for some questions it contains the worked answer
        numericEntry:
          full.question_type === 'short_answer' &&
          isNumericAnswer(String(servedEntry?.correct_answer ?? '')),
        similar: similarMode,
        // Set only when the question comes from another class
        otherGrade: neighbour
          ? { number: Number(neighbour.grade_number), higher: Number(neighbour.grade_offset) > 0 }
          : null,
      },
      progress: {
        current: similarMode ? sess.answeredCount : sess.answeredCount + 1,
        total: sess.totalLimit,
        theta: sess.theta,
      },
    });
  } catch (err) {
    console.error('[quiz/next] error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan. Coba lagi.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
