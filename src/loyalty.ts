import { assertNonNegativeInteger, assertPositiveInteger } from './validation.js';

export interface LoyaltyEarnRule {
  /** Points awarded per `perMinor` minor units spent (positive integer). */
  points: number;
  /** Spend in minor units that earns `points` (positive integer). */
  perMinor: number;
}

export interface LoyaltyRedeemRule {
  /** Value in minor units of a single point (positive integer). */
  pointValueMinor: number;
  /** Minimum points that may be redeemed at once (default 1). */
  minPoints?: number;
}

export interface LoyaltyRedemption {
  pointsUsed: number;
  discountMinor: number;
  remainingPoints: number;
}

/**
 * Calculates the points earned for an eligible spend. Partial blocks of
 * `perMinor` earn nothing (e.g. 1 point per 100 minor units: 1999 earns 19).
 *
 * @param eligibleMinor Amount in minor units that earns points (non-negative integer)
 * @param rule Earn rule
 */
export function calculateLoyaltyPoints(eligibleMinor: number, rule: LoyaltyEarnRule): number {
  assertNonNegativeInteger(eligibleMinor, 'Eligible amount must be a non-negative integer in minor units');
  assertPositiveInteger(rule.points, 'Loyalty points per block must be a positive integer');
  assertPositiveInteger(rule.perMinor, 'Loyalty spend block must be a positive integer in minor units');
  return Math.floor(eligibleMinor / rule.perMinor) * rule.points;
}

/**
 * Converts points into a discount without exceeding the bill or the balance.
 * Only whole points are used; if the usable points are below `minPoints`
 * nothing is redeemed.
 *
 * @param balancePoints Points available to the customer (non-negative integer)
 * @param billMinor Amount due in minor units the discount may apply to (non-negative integer)
 * @param rule Redeem rule
 * @param requestedPoints Optional cap on the points to use (non-negative integer)
 */
export function redeemLoyaltyPoints(
  balancePoints: number,
  billMinor: number,
  rule: LoyaltyRedeemRule,
  requestedPoints: number = balancePoints,
): LoyaltyRedemption {
  assertNonNegativeInteger(balancePoints, 'Points balance must be a non-negative integer');
  assertNonNegativeInteger(billMinor, 'Bill amount must be a non-negative integer in minor units');
  assertNonNegativeInteger(requestedPoints, 'Requested points must be a non-negative integer');
  assertPositiveInteger(rule.pointValueMinor, 'Point value must be a positive integer in minor units');
  const minPoints = rule.minPoints ?? 1;
  assertPositiveInteger(minPoints, 'Minimum redeemable points must be a positive integer');

  const coveringBill = Math.floor(billMinor / rule.pointValueMinor);
  const pointsUsed = Math.min(balancePoints, requestedPoints, coveringBill);
  if (pointsUsed < minPoints) {
    return { pointsUsed: 0, discountMinor: 0, remainingPoints: balancePoints };
  }
  return {
    pointsUsed,
    discountMinor: pointsUsed * rule.pointValueMinor,
    remainingPoints: balancePoints - pointsUsed,
  };
}
