// Item Response Theory (IRT) engine for Kreativa.
// Theta (mastery_level) lives in the 0.00–1.00 range to match the ERD.

export type DiffBand = 'easy' | 'medium' | 'hard';
export type MasteryLabel =
  | 'Foundational'
  | 'Basic'
  | 'Menengah'
  | 'Mahir'
  | 'Expert';

const BASE_STEP = 0.05;

export function clampTheta(theta: number): number {
  if (Number.isNaN(theta)) return 0;
  return Math.max(0, Math.min(1, theta));
}

/** Stored difficulty is 1–10, so 1 is the easiest. Values below 1 are on the old 0–1 scale. */
export function toUnitDifficulty(difficulty: number): number {
  if (!Number.isFinite(difficulty)) return 0.5;
  const unit = difficulty >= 1 ? difficulty / 10 : difficulty;
  return clampTheta(unit);
}

/**
 * IRT-inspired ability update.
 * The step size scales with the difference between theta and difficulty:
 * - Correct on a hard question (difficulty > theta) → bigger gain
 * - Correct on an easy question (difficulty < theta) → smaller gain
 * - Wrong on an easy question (difficulty < theta) → bigger drop
 * - Wrong on a hard question (difficulty > theta) → smaller drop
 */
export function updateAbility(
  currentTheta: number,
  isCorrect: boolean,
  difficulty?: number
): number {
  const d = toUnitDifficulty(difficulty ?? 5);
  const gap = Math.abs(d - currentTheta);
  const scaleFactor = 1 + gap;

  if (isCorrect) {
    const step = BASE_STEP * scaleFactor * (d >= currentTheta ? 1.2 : 0.8);
    return clampTheta(currentTheta + step);
  }
  const step = BASE_STEP * scaleFactor * (d <= currentTheta ? 1.2 : 0.8);
  return clampTheta(currentTheta - step);
}

export function getDiffBand(theta: number): DiffBand {
  const t = clampTheta(theta);
  if (t < 0.35) return 'easy';
  if (t < 0.65) return 'medium';
  return 'hard';
}

export function getMasteryLabel(theta: number): MasteryLabel {
  const pct = Math.round(clampTheta(theta) * 100);
  if (pct >= 80) return 'Expert';
  if (pct >= 60) return 'Mahir';
  if (pct >= 40) return 'Menengah';
  if (pct >= 20) return 'Basic';
  return 'Foundational';
}

const MASTERY_KEY_MAP: Record<MasteryLabel, string> = {
  Foundational: 'levelFoundational',
  Basic: 'levelBasic',
  Menengah: 'levelIntermediate',
  Mahir: 'levelAdvanced',
  Expert: 'levelExpert',
};

export function getMasteryLabelLocalized(theta: number, t: Record<string, string>): string {
  const label = getMasteryLabel(theta);
  const key = MASTERY_KEY_MAP[label];
  return t[key] ?? label;
}

export function masteryToPct(theta: number): number {
  return Math.round(clampTheta(theta) * 100);
}

interface PoolQuestion {
  id: number | string;
  difficulty: number;
}

/** Random unanswered question at or below maxDifficulty (easy band is 0.35). */
export function selectRandomInBand<T extends PoolQuestion>(
  pool: T[],
  answeredIds: Set<string>,
  maxDifficulty: number
): T | null {
  const candidates = pool.filter(
    (q) => !answeredIds.has(String(q.id)) && toUnitDifficulty(Number(q.difficulty)) <= maxDifficulty
  );
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function selectNextQuestion<T extends PoolQuestion>(
  pool: T[],
  answeredIds: Set<string>,
  currentTheta: number
): T | null {
  const target = clampTheta(currentTheta);
  let best: T | null = null;
  let bestDelta = Infinity;
  for (const q of pool) {
    if (answeredIds.has(String(q.id))) continue;
    const delta = Math.abs(toUnitDifficulty(Number(q.difficulty)) - target);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = q;
    }
  }
  return best;
}
