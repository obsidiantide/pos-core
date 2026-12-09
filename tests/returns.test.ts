import { describe, it, expect } from 'vitest';
import { planReturn } from '../src/returns.js';
import type { CartItem } from '../src/cart.js';

const sold: CartItem[] = [
  { id: 'a', name: 'Coffee', priceMinor: 350, quantity: 3 },
  { id: 'b', name: 'Cake', priceMinor: 500, quantity: 1 },
];

describe('planReturn', () => {
  it('computes refund and restock for a partial return', () => {
    const plan = planReturn(sold, [{ itemId: 'a', quantity: 2 }]);
    expect(plan.totalRefundMinor).toBe(700);
    expect(plan.restockQuantities).toEqual({ a: 2 });
    expect(plan.lines).toEqual([{ itemId: 'a', name: 'Coffee', quantity: 2, refundMinor: 700, restock: true }]);
  });

  it('does not restock damaged goods but still refunds them', () => {
    const plan = planReturn(sold, [{ itemId: 'b', quantity: 1, restock: false }]);
    expect(plan.totalRefundMinor).toBe(500);
    expect(plan.restockQuantities).toEqual({});
  });

  it('splits one item into restocked and damaged lines', () => {
    const plan = planReturn(sold, [
      { itemId: 'a', quantity: 1 },
      { itemId: 'a', quantity: 1, restock: false },
    ]);
    expect(plan.lines).toHaveLength(2);
    expect(plan.restockQuantities).toEqual({ a: 1 });
    expect(plan.totalRefundMinor).toBe(700);
  });

  it('merges repeated lines of the same item', () => {
    const plan = planReturn(sold, [
      { itemId: 'a', quantity: 1 },
      { itemId: 'a', quantity: 1 },
    ]);
    expect(plan.lines).toHaveLength(1);
    expect(plan.lines[0].quantity).toBe(2);
  });

  it('accounts for earlier returns', () => {
    expect(() => planReturn(sold, [{ itemId: 'a', quantity: 2 }], { alreadyReturned: { a: 2 } })).toThrow(/only 1 left/);
    const plan = planReturn(sold, [{ itemId: 'a', quantity: 1 }], { alreadyReturned: { a: 2 } });
    expect(plan.totalRefundMinor).toBe(350);
  });

  it('rejects more than was sold, even across split lines', () => {
    expect(() =>
      planReturn(sold, [
        { itemId: 'b', quantity: 1 },
        { itemId: 'b', quantity: 1, restock: false },
      ])
    ).toThrow(/Cannot return 2 of b/);
  });

  it('rejects unknown items and invalid quantities', () => {
    expect(() => planReturn(sold, [{ itemId: 'zzz', quantity: 1 }])).toThrow(/not part of the original sale/);
    expect(() => planReturn(sold, [{ itemId: 'a', quantity: 0 }])).toThrow();
    expect(() => planReturn(sold, [{ itemId: 'a', quantity: 1.5 }])).toThrow();
  });

  it('returns an empty plan for no requests', () => {
    expect(planReturn(sold, [])).toEqual({ lines: [], totalRefundMinor: 0, restockQuantities: {} });
  });
});
