import { describe, expect, it } from 'vitest';
import { allocateSplitCharges } from '../src/index.js';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('allocateSplitCharges', () => {
  it('returns shares unchanged when there are no charges', () => {
    const result = allocateSplitCharges([1000, 2000]);
    expect(result.map((r) => r.totalMinor)).toEqual([1000, 2000]);
  });

  it('allocates tip proportionally to each share', () => {
    const result = allocateSplitCharges([1000, 3000], { tipMinor: 400 });
    expect(result.map((r) => r.tipMinor)).toEqual([100, 300]);
    expect(result.map((r) => r.totalMinor)).toEqual([1100, 3300]);
  });

  it('keeps allocated charges summing exactly despite rounding', () => {
    const shares = [333, 333, 334];
    const result = allocateSplitCharges(shares, { tipMinor: 101, serviceChargeMinor: 77 });
    expect(sum(result.map((r) => r.tipMinor))).toBe(101);
    expect(sum(result.map((r) => r.serviceChargeMinor))).toBe(77);
    expect(sum(result.map((r) => r.totalMinor))).toBe(sum(shares) + 101 + 77);
  });

  it('gives nothing to zero shares when others are positive', () => {
    const result = allocateSplitCharges([0, 500, 500], { tipMinor: 100 });
    expect(result[0].tipMinor).toBe(0);
    expect(result[1].tipMinor + result[2].tipMinor).toBe(100);
  });

  it('splits evenly when all shares are zero', () => {
    const result = allocateSplitCharges([0, 0, 0], { serviceChargeMinor: 10 });
    expect(result.map((r) => r.serviceChargeMinor)).toEqual([4, 3, 3]);
  });

  it('works with shares produced by splitEvenly', () => {
    const result = allocateSplitCharges([334, 333, 333], { tipMinor: 100 });
    expect(sum(result.map((r) => r.tipMinor))).toBe(100);
  });

  it('rejects empty shares and invalid amounts', () => {
    expect(() => allocateSplitCharges([])).toThrow();
    expect(() => allocateSplitCharges([100], { tipMinor: -1 })).toThrow();
    expect(() => allocateSplitCharges([100], { serviceChargeMinor: 1.5 })).toThrow();
    expect(() => allocateSplitCharges([100.5])).toThrow();
  });
});
