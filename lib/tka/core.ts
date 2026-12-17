/**
 * TKA grading logic (tka_partial scoring).
 *
 * item_type:
 *   mc        → single correct option, correct=1 wrong=0
 *   multi     → multiple correct options, correct=1pt each, -0.25 per wrong selection
 *   tf_multi  → true/false per statement, 1pt per correct statement
 *   numeric   → exact number match (via string comparison of normalized value)
 *   short_text → case-insensitive trimmed match
 */

export type TkaItemType = 'mc' | 'multi' | 'tf_multi' | 'numeric' | 'short_text';

export interface TkaItemRaw {
  id: bigint | number | string;
  item_type: TkaItemType;
  stem_html: string;
  figure_svg?: string | null;
  figure_url?: string | null;
  options_json: unknown; // array of { key, text_html }
  answer_json: unknown;  // correct answer(s)
  steps_json?: unknown;
  cognitive_level: string;
  skill_id: number;
  est_seconds?: number | null;
  passage_id?: number | null;
}

export interface ClientItem {
  id: string;
  itemType: TkaItemType;
  stemHtml: string;
  figureSvg?: string | null;
  figureUrl?: string | null;
  options: { key: string; textHtml: string }[];
  cognitiveLevel: string;
  skillId: number;
  estSeconds: number;
  passageId?: number | null;
}

export interface ScoreResult {
  points: number;   // 0–1 (fraction of max for this item)
  isCorrect: boolean;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Parse options_json which may be [{key,text_html}], [{text}], or plain string[] */
function parseOptions(raw: unknown): { key: string; textHtml: string }[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const first = raw[0];
  if (typeof first === 'string') {
    return (raw as string[]).map((text, i) => ({ key: OPTION_KEYS[i] ?? String(i + 1), textHtml: text }));
  }
  if (typeof first === 'object' && first !== null) {
    return (raw as Record<string, unknown>[]).map((o, i) => ({
      key: (o.key as string) || (o.label as string) || OPTION_KEYS[i] || String(i + 1),
      textHtml: (o.text_html as string) || (o.text as string) || (o.value as string) || '',
    }));
  }
  return [];
}

/** Resolve answer_json to a string key, given the parsed options list */
export function resolveAnswerKey(answer: unknown, options: { key: string }[]): string {
  if (answer === null || answer === undefined) return '';
  if (typeof answer === 'string') return answer.trim().toUpperCase();
  if (typeof answer === 'number') return options[answer]?.key ?? OPTION_KEYS[answer] ?? String(answer);
  if (typeof answer === 'object') {
    const obj = answer as Record<string, unknown>;
    if (typeof obj.index === 'number') return options[obj.index]?.key ?? OPTION_KEYS[obj.index] ?? String(obj.index);
    if (typeof obj.key === 'string') return obj.key.trim().toUpperCase();
  }
  return String(answer).trim().toUpperCase();
}

/** Strip answer/solution fields before sending to client */
export function formatItemForClient(item: TkaItemRaw): ClientItem {
  const options = parseOptions(item.options_json);

  return {
    id: String(item.id),
    itemType: item.item_type,
    stemHtml: item.stem_html,
    figureSvg: item.figure_svg ?? null,
    figureUrl: item.figure_url ?? null,
    options,
    cognitiveLevel: item.cognitive_level,
    skillId: item.skill_id,
    estSeconds: item.est_seconds ?? 60,
    passageId: item.passage_id ?? null,
  };
}

/** Whether the student filled something in; a cleared input or an empty selection does not count. */
export function isAnswered(answer: unknown): boolean {
  if (answer === null || answer === undefined) return false;
  if (typeof answer === 'string') return answer.trim() !== '';
  if (typeof answer === 'object') return Object.keys(answer).length > 0;
  return true;
}

/** Normalize a student answer to a canonical JSON-serializable form */
export function normalizeAnswer(raw: unknown): unknown {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') return raw.trim().toLowerCase();
  if (Array.isArray(raw)) return (raw as string[]).map((s) => String(s).trim().toLowerCase()).sort();
  return raw;
}

/**
 * Grade a student answer against an item.
 * Returns points as fraction 0–1 (multiply by max_points when storing).
 */
export function scoreItem(item: TkaItemRaw, studentAnswer: unknown): ScoreResult {
  const answer = item.answer_json;
  const parsedOptions = parseOptions(item.options_json);

  switch (item.item_type) {
    case 'mc': {
      // answer_json may be "A", 0, or {index:0}
      const correct = resolveAnswerKey(answer, parsedOptions);
      const given = resolveAnswerKey(studentAnswer, parsedOptions);
      const isCorrect = given !== '' && given === correct;
      return { points: isCorrect ? 1 : 0, isCorrect };
    }

    case 'multi': {
      // answer_json = array of correct keys or indexes
      const rawCorrect = Array.isArray(answer) ? answer : [];
      const correctKeys = new Set(rawCorrect.map((k) => resolveAnswerKey(k, parsedOptions)));
      const givenKeys = Array.isArray(studentAnswer)
        ? (studentAnswer as unknown[]).map((k) => resolveAnswerKey(k, parsedOptions))
        : [];

      let pts = 0;
      for (const k of givenKeys) {
        if (correctKeys.has(k)) pts += 1;
        else pts -= 0.25; // penalty for wrong selection
      }
      pts = Math.max(0, pts);
      const maxPts = correctKeys.size;
      const fraction = maxPts > 0 ? pts / maxPts : 0;
      return { points: Math.min(1, fraction), isCorrect: fraction >= 1 };
    }

    case 'tf_multi': {
      // answer_json = object { "1": true, "2": false, ... }
      const correctMap = typeof answer === 'object' && answer !== null ? answer as Record<string, boolean> : {};
      const givenMap = typeof studentAnswer === 'object' && studentAnswer !== null
        ? studentAnswer as Record<string, boolean>
        : {};
      const keys = Object.keys(correctMap);
      if (keys.length === 0) return { points: 0, isCorrect: false };
      let correct = 0;
      for (const k of keys) {
        if (givenMap[k] === correctMap[k]) correct++;
      }
      const fraction = correct / keys.length;
      return { points: fraction, isCorrect: fraction >= 1 };
    }

    case 'numeric': {
      const correctVal = String(answer ?? '').trim().replace(',', '.');
      const givenVal = String(studentAnswer ?? '').trim().replace(',', '.');
      const isCorrect = givenVal !== '' && parseFloat(givenVal) === parseFloat(correctVal);
      return { points: isCorrect ? 1 : 0, isCorrect };
    }

    case 'short_text': {
      const correctStr = String(answer ?? '').trim().toLowerCase();
      const givenStr = String(studentAnswer ?? '').trim().toLowerCase();
      const isCorrect = givenStr !== '' && givenStr === correctStr;
      return { points: isCorrect ? 1 : 0, isCorrect };
    }

    default:
      return { points: 0, isCorrect: false };
  }
}

/** Compute stars from score percentage */
export function computeStars(scorePct: number): number {
  if (scorePct >= 90) return 3;
  if (scorePct >= 70) return 2;
  if (scorePct >= 50) return 1;
  return 0;
}

/** XP per session type */
export const TKA_XP_PER_ITEM: Record<string, number> = {
  practice: 10,
  tryout: 15,
  diagnostic: 20,
};
