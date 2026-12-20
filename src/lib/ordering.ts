// Pure fractional-ordering math. No I/O, unit-testable.
export const GAP = 1024;
export const MIN_GAP = 1e-6;

/** Position for an item inserted between `before` and `after` (null = list edge). */
export function positionBetween(before: number | null, after: number | null): number | null {
  if (before === null && after === null) return GAP;
  if (before === null) return after! - GAP;
  if (after === null) return before + GAP;
  const mid = (before + after) / 2;
  return after - before < MIN_GAP ? null : mid; // null => caller must rebalance
}

/** Evenly re-spaced positions; used only when gaps are exhausted. */
export function rebalance(ids: string[]): Map<string, number> {
  return new Map(ids.map((id, i) => [id, (i + 1) * GAP]));
}
