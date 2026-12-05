import { describe, it, expect } from 'vitest';
import { planRefund } from '../src/refund.js';
import type { PaymentTender } from '../src/payment.js';

function tender(
  id: string,
  method: PaymentTender['method'],
  amountMinor: number,
  timestamp: number
): PaymentTender {
  return { id, method, amountMinor, tenderedMinor: amountMinor, changeMinor: 0, timestamp };
}

const sale = [tender('t1', 'cash', 3000, 1), tender('t2', 'card', 2000, 2)];

describe('planRefund', () => {
  it('refunds the most recent tender first', () => {
    const plan = planRefund(sale, 1500);
    expect(plan.allocations).toEqual([{ tenderId: 't2', method: 'card', amountMinor: 1500 }]);
    expect(plan.unallocatedMinor).toBe(0);
  });

  it('spills over to earlier tenders', () => {
    const plan = planRefund(sale, 4000);
    expect(plan.allocations).toEqual([
      { tenderId: 't2', method: 'card', amountMinor: 2000 },
      { tenderId: 't1', method: 'cash', amountMinor: 2000 },
    ]);
    expect(plan.unallocatedMinor).toBe(0);
  });

  it('reports the part that exceeds what was paid', () => {
    const plan = planRefund(sale, 6000);
    expect(plan.allocations.reduce((s, a) => s + a.amountMinor, 0)).toBe(5000);
    expect(plan.unallocatedMinor).toBe(1000);
  });

  it('respects amounts already refunded', () => {
    const plan = planRefund(sale, 2500, { alreadyRefundedMinor: { t2: 1500 } });
    expect(plan.allocations).toEqual([
      { tenderId: 't2', method: 'card', amountMinor: 500 },
      { tenderId: 't1', method: 'cash', amountMinor: 2000 },
    ]);
  });

  it('skips fully refunded tenders', () => {
    const plan = planRefund(sale, 1000, { alreadyRefundedMinor: { t2: 2000 } });
    expect(plan.allocations).toEqual([{ tenderId: 't1', method: 'cash', amountMinor: 1000 }]);
  });

  it('never refunds change given back to the customer', () => {
    const cash: PaymentTender = {
      ...tender('c1', 'cash', 3500, 1),
      tenderedMinor: 5000,
      changeMinor: 1500,
    };
    const plan = planRefund([cash], 5000);
    expect(plan.allocations).toEqual([{ tenderId: 'c1', method: 'cash', amountMinor: 3500 }]);
    expect(plan.unallocatedMinor).toBe(1500);
  });

  it('breaks timestamp ties by later position first', () => {
    const plan = planRefund([tender('a', 'cash', 1000, 5), tender('b', 'card', 1000, 5)], 500);
    expect(plan.allocations[0].tenderId).toBe('b');
  });

  it('does not mutate the input', () => {
    const copy = [...sale];
    planRefund(sale, 100);
    expect(sale).toEqual(copy);
  });

  it.each([0, -100, 1.5, NaN])('rejects invalid refund amount %s', (amount) => {
    expect(() => planRefund(sale, amount)).toThrow('Refund amount');
  });

  it('rejects an invalid already-refunded amount', () => {
    expect(() => planRefund(sale, 100, { alreadyRefundedMinor: { t2: -1 } })).toThrow('t2');
  });
});
