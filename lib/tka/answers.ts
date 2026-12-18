/**
 * Answer-key helpers for the general (bank) Try Out.
 *
 * tka_items.answer_json is stored as {index} (mc), {indexes} (multi) or {values} (tf_multi), in the
 * ORIGINAL option order. Per student the options of mc/multi items are shuffled, so the key has to be
 * re-expressed in the shuffled order. The grading code (scoreItem) and the review screen both work with
 * the canonical form: "B" (mc), ["A","C"] (multi), {"1":true,"2":false} (tf_multi).
 */

const KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** perm[newPosition] = originalIndex */
export function makePermutation(n: number): number[] {
  return shuffle(Array.from({ length: n }, (_, i) => i));
}

/** Applies perm to a list: out[newPosition] = list[perm[newPosition]] */
export function applyPermutation<T>(list: T[], perm: number[] | undefined): T[] {
  if (!perm || perm.length !== list.length) return list;
  return perm.map((orig) => list[orig]);
}

function origIndexes(answer: unknown): number[] {
  if (Array.isArray(answer)) return answer.filter((x): x is number => typeof x === 'number');
  if (answer && typeof answer === 'object') {
    const o = answer as Record<string, unknown>;
    if (Array.isArray(o.indexes)) return (o.indexes as unknown[]).filter((x): x is number => typeof x === 'number');
    if (typeof o.index === 'number') return [o.index];
  }
  if (typeof answer === 'number') return [answer];
  return [];
}

/**
 * Canonical answer in the (possibly shuffled) display order.
 * Answers already in canonical form (letters, key arrays, {"1":true}) pass through unchanged.
 */
export function canonicalAnswer(itemType: string, answer: unknown, perm?: number[]): unknown {
  if (itemType === 'tf_multi') {
    if (answer && typeof answer === 'object' && Array.isArray((answer as { values?: unknown }).values)) {
      const values = (answer as { values: unknown[] }).values;
      return Object.fromEntries(values.map((v, i) => [String(i + 1), v === true]));
    }
    return answer;
  }
  if (itemType === 'mc' || itemType === 'multi') {
    const isLegacy = typeof answer === 'number' || (answer && typeof answer === 'object' && !Array.isArray(answer)
      && ('index' in (answer as object) || 'indexes' in (answer as object)));
    if (!isLegacy) return answer;
    const toKey = (orig: number) => {
      const pos = perm ? perm.indexOf(orig) : orig;
      return KEYS[pos < 0 ? orig : pos] ?? String(orig);
    };
    const idx = origIndexes(answer);
    if (itemType === 'mc') return idx.length > 0 ? toKey(idx[0]) : '';
    return idx.map(toKey).sort();
  }
  return answer;
}
