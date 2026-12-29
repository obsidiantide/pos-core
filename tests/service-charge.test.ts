import { describe, expect, it } from 'vitest';
import { calculateServiceCharge } from '../src/index';

describe('calculateServiceCharge', () => {
  it('applies a percentage to the base amount with rounding', () => {
    expect(calculateServiceCharge(10000, { type: 'percentage', value: 10 })).toBe(1000);
    expect(calculateServiceCharge(1005, { type: 'percentage', value: 10 })).toBe(101);
    expect(calculateServiceCharge(999, { type: 'percentage', value: 12.5 })).toBe(125);
  });

  it('returns a fixed charge regardless of the base amount size', () => {
    expect(calculateServiceCharge(50, { type: 'fixed', value: 300 })).toBe(300);
    expect(calculateServiceCharge(100000, { type: 'fixed', value: 300 })).toBe(300);
  });

  it('charges nothing for an empty base amount', () => {
    expect(calculateServiceCharge(0, { type: 'fixed', value: 300 })).toBe(0);
    expect(calculateServiceCharge(0, { type: 'percentage', value: 10 })).toBe(0);
    expect(calculateServiceCharge(-5, { type: 'percentage', value: 10 })).toBe(0);
  });

  it('returns zero for a zero-value charge', () => {
    expect(calculateServiceCharge(1000, { type: 'percentage', value: 0 })).toBe(0);
    expect(calculateServiceCharge(1000, { type: 'fixed', value: 0 })).toBe(0);
  });

  it('rejects invalid definitions', () => {
    expect(() => calculateServiceCharge(1000, { type: 'percentage', value: -1 })).toThrow();
    expect(() => calculateServiceCharge(1000, { type: 'percentage', value: 101 })).toThrow();
    expect(() => calculateServiceCharge(1000, { type: 'percentage', value: NaN })).toThrow();
    expect(() => calculateServiceCharge(1000, { type: 'fixed', value: 10.5 })).toThrow();
    expect(() => calculateServiceCharge(1000, { type: 'fixed', value: -10 })).toThrow();
    expect(() => calculateServiceCharge(1000, { type: 'bogus', value: 1 } as never)).toThrow();
  });
});
