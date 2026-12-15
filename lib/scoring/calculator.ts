// Scoring formula matching refs/kreativa_mockup.jsx.
// base = round(difficulty * 100)
// time bonus tiers (timeLeftSec, where session starts at 60s):
//   >50 → +50%, >40 → +30%, >20 → +10%, else 0
// streak multiplier:
//   >=10 → ×2, >=5 → ×1.5, >=3 → ×1.25, else ×1

export interface ScoreInput {
  isCorrect: boolean;
  difficulty: number; // 1–10, or legacy 0.00–1.00
  timeLeftSec: number; // remaining seconds out of MAX_TIME_SEC
  streak: number; // streak after this answer (correct streak count)
}

export const MAX_TIME_SEC = 60;

export function timeBonusMultiplier(timeLeftSec: number): number {
  if (timeLeftSec > 50) return 1.5;
  if (timeLeftSec > 40) return 1.3;
  if (timeLeftSec > 20) return 1.1;
  return 1;
}

export function streakMultiplier(streak: number): number {
  if (streak >= 10) return 2;
  if (streak >= 5) return 1.5;
  if (streak >= 3) return 1.25;
  return 1;
}

export function calculateScore(input: ScoreInput): number {
  const { isCorrect, difficulty, timeLeftSec, streak } = input;
  if (!isCorrect) return 0;
  const unit = difficulty > 1 ? difficulty / 10 : difficulty;
  const base = Math.round(Math.max(0, Math.min(1, unit)) * 100);
  const tb = timeBonusMultiplier(timeLeftSec);
  const sm = streakMultiplier(streak);
  return Math.round(base * tb * sm);
}

// Convenience: compute timeLeftSec from elapsed time taken.
export function timeLeftFromElapsed(elapsedSec: number): number {
  return Math.max(0, MAX_TIME_SEC - elapsedSec);
}
