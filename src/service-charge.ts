import { assertNonNegativeInteger } from './validation.js';

export type ServiceChargeType = 'percentage' | 'fixed';

export interface ServiceCharge {
  type: ServiceChargeType;
  /** Percentage (0-100) or fixed amount in minor units */
  value: number;
  /** Whether tax applies to the charge (at the cart's default tax rate) */
  taxable?: boolean;
}

/**
 * Validates a service charge definition. Throws on negative or invalid values.
 */
export function assertValidServiceCharge(charge: ServiceCharge): void {
  if (charge.type !== 'percentage' && charge.type !== 'fixed') {
    throw new Error('Service charge type must be "percentage" or "fixed"');
  }
  if (charge.type === 'percentage') {
    if (!Number.isFinite(charge.value) || charge.value < 0 || charge.value > 100) {
      throw new Error('Service charge percentage must be between 0 and 100');
    }
  } else {
    assertNonNegativeInteger(charge.value, 'Fixed service charge must be a non-negative integer in minor units');
  }
}

/**
 * Calculates the service charge in minor units.
 *
 * A percentage charge is applied to `baseAmountMinor` (usually the amount after
 * discounts) and rounded to the nearest minor unit. A fixed charge is returned
 * as is, but only when there is something to charge for (`baseAmountMinor > 0`).
 */
export function calculateServiceCharge(baseAmountMinor: number, charge: ServiceCharge): number {
  assertValidServiceCharge(charge);
  if (baseAmountMinor <= 0 || charge.value === 0) {
    return 0;
  }
  if (charge.type === 'percentage') {
    return Math.round((baseAmountMinor * charge.value) / 100);
  }
  return charge.value;
}
