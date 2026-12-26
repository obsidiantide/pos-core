import { describe, expect, it } from 'vitest';
import { breakDownChange } from '../src/index';

const AZN = [20000, 10000, 5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 1];

describe('breakDownChange', () => {
  it('uses the largest denominations first', () => {
    expect(breakDownChange(1730, [1000, 500, 100, 50, 10])).toEqual({
      counts: [
        { denominationMinor: 1000, count: 1 },
        { denominationMinor: 500, count: 1 },
        { denominationMinor: 100, count: 2 },
        { denominationMinor: 10, count: 3 },
      ],
      remainderMinor: 0,
    });
  });

  it('accepts denominations in any order and ignores duplicates', () => {
    const a = breakDownChange(260, [50, 100, 100, 10]);
    const b = breakDownChange(260, [100, 50, 10]);
    expect(a).toEqual(b);
    expect(a.counts).toEqual([
      { denominationMinor: 100, count: 2 },
      { denominationMinor: 50, count: 1 },
      { denominationMinor: 10, count: 1 },
    ]);
  });

  it('returns an empty breakdown for zero change', () => {
    expect(breakDownChange(0, AZN)).toEqual({ counts: [], remainderMinor: 0 });
  });

  it('reports a remainder when the smallest denomination does not fit', () => {
    expect(breakDownChange(1234, [1000, 100, 50])).toEqual({
      counts: [
        { denominationMinor: 1000, count: 1 },
        { denominationMinor: 100, count: 2 },
      ],
      remainderMinor: 34,
    });
    expect(breakDownChange(40, [])).toEqual({ counts: [], remainderMinor: 40 });
  });

  it('always adds back up to the amount', () => {
    for (let amount = 0; amount < 5000; amount += 37) {
      const { counts, remainderMinor } = breakDownChange(amount, AZN);
      const total = counts.reduce((s, c) => s + c.denominationMinor * c.count, 0);
      expect(total + remainderMinor).toBe(amount);
      expect(remainderMinor).toBe(0);
    }
  });

  it('rejects invalid input', () => {
    expect(() => breakDownChange(-1, AZN)).toThrow();
    expect(() => breakDownChange(1.5, AZN)).toThrow();
    expect(() => breakDownChange(100, [0, 10])).toThrow();
    expect(() => breakDownChange(100, [2.5])).toThrow();
  });
});
