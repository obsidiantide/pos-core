import { assertNonNegativeInteger } from './validation.js';

export interface ChangeBreakdown {
  /** Denomination (minor units) -> number of notes/coins, largest first */
  counts: Array<{ denominationMinor: number; count: number }>;
  /** Amount that cannot be paid out with the given denominations */
  remainderMinor: number;
}

/**
 * Breaks a change amount into notes and coins using the largest denominations first.
 * Denominations may be given in any order; duplicates are ignored.
 * `remainderMinor` is non-zero only when the smallest denomination does not divide
 * the amount (e.g. when cash rounding was not applied beforehand).
 */
export function breakDownChange(changeMinor: number, denominationsMinor: number[]): ChangeBreakdown {
  assertNonNegativeInteger(changeMinor, 'changeMinor must be a non-negative integer');
  for (const d of denominationsMinor) {
    if (!Number.isInteger(d) || d <= 0) {
      throw new Error('denominations must be positive integers');
    }
  }

  const sorted = Array.from(new Set(denominationsMinor)).sort((a, b) => b - a);
  const counts: ChangeBreakdown['counts'] = [];
  let rest = changeMinor;
  for (const denominationMinor of sorted) {
    const count = Math.floor(rest / denominationMinor);
    if (count > 0) {
      counts.push({ denominationMinor, count });
      rest -= count * denominationMinor;
    }
  }
  return { counts, remainderMinor: rest };
}
