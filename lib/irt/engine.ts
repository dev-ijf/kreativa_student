// Minimal IRT utilities kept for profile page display

export function masteryToPct(theta: number): number {
  return Math.round(Math.min(1, Math.max(0, theta)) * 100);
}

export function getMasteryLabel(theta: number): string {
  if (theta < 0.2) return 'Foundational';
  if (theta < 0.4) return 'Basic';
  if (theta < 0.6) return 'Menengah';
  if (theta < 0.8) return 'Mahir';
  return 'Expert';
}

export function getMasteryLabelLocalized(
  theta: number,
  t: Record<string, string>
): string {
  if (theta < 0.2) return t.levelFoundational ?? 'Foundational';
  if (theta < 0.4) return t.levelBasic ?? 'Basic';
  if (theta < 0.6) return t.levelMenengah ?? 'Menengah';
  if (theta < 0.8) return t.levelMahir ?? 'Mahir';
  return t.levelExpert ?? 'Expert';
}
