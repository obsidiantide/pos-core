import { describe, expect, it } from 'vitest';
import { splitByWeights, splitEvenly } from '../src/index';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('splitEvenly', () => {
  it('splits exactly when divisible', () => {
    expect(splitEvenly(900, 3)).toEqual([300, 300, 300]);
  });

  it('gives the extra units to the first shares', () => {
    expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]);
    expect(splitEvenly(2, 5)).toEqual([1, 1, 0, 0, 0]);
  });

  it('handles zero total and a single part', () => {
    expect(splitEvenly(0, 4)).toEqual([0, 0, 0, 0]);
    expect(splitEvenly(777, 1)).toEqual([777]);
  });

  it('always sums to the total and stays within one unit', () => {
    for (let total = 0; total < 200; total += 7) {
      for (let parts = 1; parts <= 9; parts++) {
        const shares = splitEvenly(total, parts);
        expect(sum(shares)).toBe(total);
        expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('rejects invalid input', () => {
    expect(() => splitEvenly(-1, 2)).toThrow();
    expect(() => splitEvenly(10.5, 2)).toThrow();
    expect(() => splitEvenly(10, 0)).toThrow();
    expect(() => splitEvenly(10, 1.5)).toThrow();
  });
});

describe('splitByWeights', () => {
  it('splits proportionally', () => {
    expect(splitByWeights(1000, [1, 1, 2])).toEqual([250, 250, 500]);
  });

  it('distributes leftovers by largest remainder', () => {
    // 100 * [1,1,1] / 3 = 33.33 each -> first gets the spare unit
    expect(splitByWeights(100, [1, 1, 1])).toEqual([34, 33, 33]);
    // remainders: 5*1%3=2, 5*2%3=1 -> first share wins the extra unit
    expect(splitByWeights(5, [1, 2])).toEqual([2, 3]);
  });

  it('never gives anything to zero weights', () => {
    expect(splitByWeights(10, [0, 1, 0, 1])).toEqual([0, 5, 0, 5]);
    expect(splitByWeights(1, [0, 3, 3])).toEqual([0, 1, 0]);
  });

  it('always sums to the total', () => {
    const weights = [3, 5, 7, 11];
    for (let total = 0; total < 300; total += 13) {
      expect(sum(splitByWeights(total, weights))).toBe(total);
    }
  });

  it('rejects invalid input', () => {
    expect(() => splitByWeights(10, [])).toThrow('empty');
    expect(() => splitByWeights(10, [0, 0])).toThrow('positive');
    expect(() => splitByWeights(10, [1, -1])).toThrow();
    expect(() => splitByWeights(-5, [1])).toThrow();
  });
});
