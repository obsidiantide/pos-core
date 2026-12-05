import type { PaymentMethod, PaymentTender } from './payment.js';
import { assertNonNegativeInteger, assertPositiveInteger } from './validation.js';

export interface RefundAllocation {
  /** Id of the original tender the money goes back to */
  tenderId: string;
  method: PaymentMethod;
  /** Amount returned to this tender in minor units */
  amountMinor: number;
}

export interface RefundPlan {
  allocations: RefundAllocation[];
  /** Part of the requested amount that no tender could absorb */
  unallocatedMinor: number;
}

export interface PlanRefundOptions {
  /** Amounts already refunded per tender id (partial earlier refunds) */
  alreadyRefundedMinor?: Record<string, number>;
}

/**
 * Splits a refund across the tenders of the original sale.
 *
 * Tenders are refunded last-in-first-out (most recent first), and each one can
 * return at most what it actually contributed to the bill (`amountMinor`, so
 * change given back is never refunded) minus what was already refunded to it.
 * Whatever cannot be placed is reported as `unallocatedMinor`.
 *
 * @param tenders Tenders of the original sale
 * @param refundMinor Amount to refund in minor units (positive integer)
 */
export function planRefund(
  tenders: readonly PaymentTender[],
  refundMinor: number,
  options: PlanRefundOptions = {}
): RefundPlan {
  assertPositiveInteger(refundMinor, 'Refund amount must be a positive integer in minor units');
  const refunded = options.alreadyRefundedMinor ?? {};

  const ordered = tenders
    .map((tender, index) => ({ tender, index }))
    .sort((a, b) => b.tender.timestamp - a.tender.timestamp || b.index - a.index);

  const allocations: RefundAllocation[] = [];
  let remaining = refundMinor;

  for (const { tender } of ordered) {
    if (remaining === 0) break;
    const done = refunded[tender.id] ?? 0;
    assertNonNegativeInteger(done, `Already refunded amount for tender ${tender.id} is invalid`);
    const available = Math.max(0, tender.amountMinor - done);
    const amountMinor = Math.min(available, remaining);
    if (amountMinor === 0) continue;
    allocations.push({ tenderId: tender.id, method: tender.method, amountMinor });
    remaining -= amountMinor;
  }

  return { allocations, unallocatedMinor: remaining };
}
