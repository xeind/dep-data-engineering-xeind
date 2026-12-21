export type LabelItem = {
  id: string;
  y: number;
};

/**
 * Spread 1D label positions so adjacent entries sit at least `minGap` apart
 * while staying within `[lo, hi]` and close to their original anchor values.
 * Works identically in pixel space (y downward) and data/log space (y upward).
 */
export function spreadPositions(
  items: LabelItem[],
  minGap: number,
  lo: number,
  hi: number,
): Map<string, number> {
  if (items.length === 0) return new Map();
  const sorted = [...items].sort((a, b) => a.y - b.y);
  const pos = sorted.map((d) => Math.min(hi, Math.max(lo, d.y)));

  for (let i = 1; i < pos.length; i++) {
    if (pos[i] < pos[i - 1] + minGap) pos[i] = pos[i - 1] + minGap;
  }
  if (pos[pos.length - 1] > hi) {
    pos[pos.length - 1] = hi;
    for (let i = pos.length - 2; i >= 0; i--) {
      if (pos[i] > pos[i + 1] - minGap) pos[i] = pos[i + 1] - minGap;
    }
  }
  if (pos[0] < lo) {
    pos[0] = lo;
    for (let i = 1; i < pos.length; i++) {
      if (pos[i] < pos[i - 1] + minGap) pos[i] = pos[i - 1] + minGap;
    }
  }

  return new Map(sorted.map((d, i) => [d.id, pos[i]]));
}
