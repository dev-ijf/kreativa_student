/** Whether a multiple-choice option is the keyed correct answer. */
export function mcOptionMatches(
  optionText: string,
  index: number,
  correctAnswer: string | null | undefined,
  options: string[]
): boolean {
  if (correctAnswer == null) return false;
  const ca = String(correctAnswer).trim();
  if (!ca) return false;
  if (ca.toLowerCase() === optionText.trim().toLowerCase()) return true;

  const letter = ca.toUpperCase();
  if (/^[A-Z]$/.test(letter)) {
    const li = letter.charCodeAt(0) - 65;
    if (li === index && index < options.length) return true;
  }

  // Numeric keys are option indexes only when they do not collide with option text
  // (e.g. correct_answer "54" must not be parsed as index 54).
  if (/^\d+$/.test(ca)) {
    const asIdx = parseInt(ca, 10);
    const collides = options.some((o) => o.trim() === ca);
    if (!collides && asIdx === index && asIdx >= 0 && asIdx < options.length) return true;
  }
  return false;
}

export function evaluateMultipleChoice(
  expected: string,
  given: string,
  options: string[]
): boolean {
  const e = expected.trim();
  const g = given.trim();
  if (!e || !g) return false;
  if (e.toLowerCase() === g.toLowerCase()) return true;

  const correctTexts = options.filter((opt, i) => mcOptionMatches(opt, i, e, options));
  if (correctTexts.some((opt) => opt.trim().toLowerCase() === g.toLowerCase())) return true;

  // Legacy clients send the option index. A numeric answer like "60" is text, not an index.
  if (/^\d+$/.test(g)) {
    const givenIdx = parseInt(g, 10);
    const collides = options.some((opt) => opt.trim() === g);
    if (!collides && givenIdx >= 0 && givenIdx < options.length) {
      if (mcOptionMatches(options[givenIdx], givenIdx, e, options)) return true;
    }
  }
  return false;
}
