import { assertNonNegativeInteger, assertPositiveInteger } from './validation.js';

/**
 * Splits an amount into `parts` shares that differ by at most one minor unit
 * and always sum to the original amount. Earlier shares receive the extra units.
 *
 * @param totalMinor Amount to split in minor units (non-negative integer)
 * @param parts Number of shares (positive integer)
 */
export function splitEvenly(totalMinor: number, parts: number): number[] {
  assertNonNegativeInteger(totalMinor, 'Amount to split must be a non-negative integer in minor units');
  assertPositiveInteger(parts, 'Number of parts must be a positive integer');
  const base = Math.floor(totalMinor / parts);
  const extra = totalMinor - base * parts;
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0));
}

/**
 * Splits an amount proportionally to `weights` using the largest-remainder
 * method, so the shares always sum exactly to `totalMinor`. Ties on the
 * remainder go to the earlier weight. Zero weights always receive zero.
 *
 * @param totalMinor Amount to split in minor units (non-negative integer)
 * @param weights Non-negative integer weights, at least one must be positive
 */
export function splitByWeights(totalMinor: number, weights: readonly number[]): number[] {
  assertNonNegativeInteger(totalMinor, 'Amount to split must be a non-negative integer in minor units');
  if (weights.length === 0) {
    throw new Error('Weights must not be empty');
  }
  weights.forEach((w) => assertNonNegativeInteger(w, 'Weights must be non-negative integers'));
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  if (weightSum === 0) {
    throw new Error('At least one weight must be positive');
  }

  const shares = weights.map((w) => Math.floor((totalMinor * w) / weightSum));
  let leftover = totalMinor - shares.reduce((sum, s) => sum + s, 0);

  const byRemainder = weights
    .map((w, index) => ({ index, remainder: (totalMinor * w) % weightSum, w }))
    .filter((item) => item.w > 0)
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);

  for (const { index } of byRemainder) {
    if (leftover === 0) break;
    shares[index] += 1;
    leftover -= 1;
  }
  return shares;
}
