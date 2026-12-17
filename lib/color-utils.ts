function parseHex(hex: string): [number, number, number] {
  const raw = hex.startsWith('#') ? hex.slice(1) : hex;
  // Expand shorthand such as #fff
  const h = raw.length === 3 ? raw.replace(/./g, '$&$&') : raw;
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((c) => Math.min(255, Math.max(0, Math.round(c))).toString(16).padStart(2, '0'))
    .join('')}`;
}

/**
 * Darken a hex color by a factor (0 = black, 1 = original).
 */
export function darkenHex(hex: string, factor: number): string {
  const [r, g, b] = parseHex(hex);
  return toHex(r * factor, g * factor, b * factor);
}

/**
 * Mix a hex color with white. amount=0 → original, amount=1 → white.
 */
export function tintHex(hex: string, amount: number): string {
  const [r, g, b] = parseHex(hex);
  return toHex(
    r + (255 - r) * amount,
    g + (255 - g) * amount,
    b + (255 - b) * amount,
  );
}

/**
 * Convert hex to rgba string.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Returns true if the color is light (should use dark text on it).
 * Uses W3C relative luminance formula.
 */
export function isLightColor(hex: string): boolean {
  const [r, g, b] = parseHex(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55;
}
