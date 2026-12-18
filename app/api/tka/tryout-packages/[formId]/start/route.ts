import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getAppSession } from '@/lib/auth-session';
import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
import { formatItemForClient, type TkaItemRaw } from '@/lib/tka/core';
import { TKA_SESSION_KEY, TKA_SESSION_TTL } from '@/lib/tka/redis-keys';
import { loadAnswers } from '@/lib/tka/session-answers';
import { applyPermutation, canonicalAnswer, makePermutation, shuffle } from '@/lib/tka/answers';

interface FormRow {
  form_id: number;
  form_code: string;
  blueprint_name: string;
  duration_min: number;
  program_level_id: number;
}

type ItemRow = TkaItemRaw & { legacy_key: string | null };

/**
 * POST /api/tka/tryout-packages/[formId]/start
 * Starts (or resumes) a general Try Out package. Item order and option order are shuffled per session.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ formId: string }> }
) {
  try {
    const session = await getAppSession(req);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const studentId = session.user.studentId;
    const { formId } = await params;
    const formIdInt = parseInt(formId, 10);
    if (!Number.isInteger(formIdInt) || formIdInt < 1) {
      return NextResponse.json({ error: 'Invalid form', code: 'INVALID_INPUT' }, { status: 400 });
    }

    // The student's active enrollment gives the level (SD/SMP/SMA) and carries XP + leaderboard
    const enrRows = await query<{ enrollment_id: number; program_id: number; level_id: number }>(
      `SELECT e.id AS enrollment_id, e.program_id, p.level_id
       FROM tka_enrollments e
       JOIN tka_programs p ON p.id = e.program_id
       WHERE e.student_id = $1 AND e.status = 'active'
       ORDER BY e.created_at DESC LIMIT 1`,
      [studentId]
    );
    if (enrRows.length === 0) return NextResponse.json({ error: 'Not enrolled', code: 'NOT_ENROLLED' }, { status: 403 });
    const { enrollment_id, program_id, level_id } = enrRows[0];

    const formRows = await query<FormRow>(
      `SELECT tf.id AS form_id, tf.form_code, tb.name AS blueprint_name, tb.duration_min, p.level_id AS program_level_id
       FROM tka_tryout_forms tf
       JOIN tka_tryout_blueprints tb ON tb.id = tf.blueprint_id
       JOIN tka_programs p ON p.id = tb.program_id
       WHERE tf.id = $1 AND tb.status = 'published' AND tb.week_id IS NULL AND p.code LIKE 'BANK\\_%'`,
      [formIdInt]
    );
    if (formRows.length === 0) return NextResponse.json({ error: 'Package not found', code: 'NOT_FOUND' }, { status: 404 });
    const form = formRows[0];
    if (form.program_level_id !== level_id) {
      return NextResponse.json({ error: 'Package is not for your level', code: 'FORBIDDEN' }, { status: 403 });
    }

    // Resume an unfinished session of this package
    const existing = await query<{ id: string; deadline_at: string | null }>(
      `SELECT id, deadline_at::text FROM tka_sessions
       WHERE enrollment_id = $1 AND tryout_form_id = $2 AND tryout_schedule_id IS NULL AND mode = 'tryout' AND status = 'in_progress'
       ORDER BY attempt_no DESC LIMIT 1`,
      [enrollment_id, formIdInt]
    );
    if (existing.length > 0) {
      const raw = await redis.get<string>(TKA_SESSION_KEY(existing[0].id));
      if (raw) {
        const state = typeof raw === 'string' ? JSON.parse(raw) : raw;
        const saved = await loadAnswers(existing[0].id);
        return NextResponse.json({
          sessionId: existing[0].id,
          items: state.items.map((i: Record<string, unknown>) => {
            const { _answerJson, _stepsJson, ...clientItem } = i;
            void _answerJson; void _stepsJson;
            return clientItem;
          }),
          answers: { ...(state.answers ?? {}), ...saved },
          durationMin: form.duration_min,
          totalItems: state.items.length,
          isResume: true,
          deadline: state.deadline,
          formCode: form.form_code,
          title: form.blueprint_name,
        });
      }
      // Redis state is gone (expired): close the old session so a fresh one can start
      await query(`UPDATE tka_sessions SET status = 'expired' WHERE id = $1 AND status = 'in_progress'`, [existing[0].id]);
    }

    const items = await query<ItemRow>(
      `SELECT i.id, i.item_type, i.stem_html, i.figure_svg, i.figure_url, i.options_json, i.answer_json,
              i.steps_json, i.cognitive_level, i.skill_id, i.est_seconds, i.passage_id, i.legacy_key
       FROM tka_tryout_form_items tfi
       JOIN tka_items i ON i.id = tfi.item_id
       WHERE tfi.form_id = $1 AND i.status = 'approved'
       ORDER BY tfi.sort_order
       LIMIT 200`,
      [formIdInt]
    );
    if (items.length === 0) return NextResponse.json({ error: 'No items in package', code: 'EMPTY' }, { status: 400 });

    const attemptRows = await query<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM tka_sessions
       WHERE enrollment_id = $1 AND tryout_form_id = $2 AND tryout_schedule_id IS NULL AND mode = 'tryout'`,
      [enrollment_id, formIdInt]
    );
    const attemptNo = Number(attemptRows[0]?.cnt ?? 0) + 1;

    // Per student: random item order, and random option order for mc/multi (statement order of tf_multi is kept)
    const perms: Record<string, number[]> = {};
    const prepared = shuffle(items).map((item) => {
      const optionList = Array.isArray(item.options_json) ? (item.options_json as unknown[]) : [];
      let perm: number[] | undefined;
      if ((item.item_type === 'mc' || item.item_type === 'multi') && optionList.length > 1) {
        perm = makePermutation(optionList.length);
        perms[String(item.id)] = perm;
      }
      const shuffledItem: TkaItemRaw = {
        ...item,
        options_json: applyPermutation(optionList, perm),
      };
      return {
        raw: shuffledItem,
        answer: canonicalAnswer(item.item_type, item.answer_json, perm),
        steps: item.steps_json,
        code: item.legacy_key,
      };
    });

    const sessionId = randomUUID();
    const now = Date.now();
    const deadlineAt = new Date(now + form.duration_min * 60 * 1000);

    await query(
      `INSERT INTO tka_sessions
         (id, enrollment_id, student_id, program_id, mode, feedback_mode,
          tryout_form_id, tryout_schedule_id, week_id, attempt_no, is_official,
          total_items, deadline_at, client_meta)
       VALUES ($1, $2, $3, $4, 'tryout', 'deferred', $5, NULL, NULL, $6, $7, $8, $9, $10::jsonb)`,
      [
        sessionId, enrollment_id, studentId, program_id,
        formIdInt, attemptNo, attemptNo === 1, prepared.length, deadlineAt.toISOString(),
        JSON.stringify({ kind: 'general_tryout', formCode: form.form_code, perms }),
      ]
    );

    const clientItems = prepared.map((p) => ({ ...formatItemForClient(p.raw), code: p.code }));
    const sessionState = {
      sessionId,
      enrollmentId: enrollment_id,
      studentId,
      programId: program_id,
      scheduleId: null,
      formId: formIdInt,
      mode: 'tryout',
      items: prepared.map((p, i) => ({ ...clientItems[i], _answerJson: p.answer, _stepsJson: p.steps })),
      answers: {} as Record<string, unknown>,
      deadline: deadlineAt.toISOString(),
      startedAt: now,
    };
    await redis.setex(TKA_SESSION_KEY(sessionId), TKA_SESSION_TTL, JSON.stringify(sessionState));

    return NextResponse.json({
      sessionId,
      items: clientItems,
      answers: {},
      durationMin: form.duration_min,
      totalItems: prepared.length,
      isResume: false,
      deadline: deadlineAt.toISOString(),
      formCode: form.form_code,
      title: form.blueprint_name,
    });
  } catch (err) {
    console.error('[tryout-packages/start] error:', err);
    return NextResponse.json({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
