import { describe, expect, it } from 'vitest';
import { calculateLoyaltyPoints, redeemLoyaltyPoints } from '../src/index.js';

describe('calculateLoyaltyPoints', () => {
  const rule = { points: 1, perMinor: 100 };

  it('awards points per full block only', () => {
    expect(calculateLoyaltyPoints(1999, rule)).toBe(19);
    expect(calculateLoyaltyPoints(2000, rule)).toBe(20);
    expect(calculateLoyaltyPoints(99, rule)).toBe(0);
  });

  it('supports multiple points per block', () => {
    expect(calculateLoyaltyPoints(1000, { points: 3, perMinor: 500 })).toBe(6);
  });

  it('returns zero for a zero amount', () => {
    expect(calculateLoyaltyPoints(0, rule)).toBe(0);
  });

  it('rejects invalid input', () => {
    expect(() => calculateLoyaltyPoints(-1, rule)).toThrow();
    expect(() => calculateLoyaltyPoints(10.5, rule)).toThrow();
    expect(() => calculateLoyaltyPoints(100, { points: 0, perMinor: 100 })).toThrow();
    expect(() => calculateLoyaltyPoints(100, { points: 1, perMinor: 0 })).toThrow();
  });
});

describe('redeemLoyaltyPoints', () => {
  const rule = { pointValueMinor: 10 };

  it('uses the whole balance when the bill is large enough', () => {
    expect(redeemLoyaltyPoints(50, 1000, rule)).toEqual({
      pointsUsed: 50,
      discountMinor: 500,
      remainingPoints: 0,
    });
  });

  it('never discounts more than the bill', () => {
    expect(redeemLoyaltyPoints(500, 255, rule)).toEqual({
      pointsUsed: 25,
      discountMinor: 250,
      remainingPoints: 475,
    });
  });

  it('honours a requested cap', () => {
    expect(redeemLoyaltyPoints(100, 10000, rule, 30)).toEqual({
      pointsUsed: 30,
      discountMinor: 300,
      remainingPoints: 70,
    });
  });

  it('redeems nothing below the minimum', () => {
    expect(redeemLoyaltyPoints(40, 1000, { ...rule, minPoints: 50 })).toEqual({
      pointsUsed: 0,
      discountMinor: 0,
      remainingPoints: 40,
    });
  });

  it('redeems nothing for an empty balance or zero bill', () => {
    expect(redeemLoyaltyPoints(0, 1000, rule).pointsUsed).toBe(0);
    expect(redeemLoyaltyPoints(100, 0, rule).discountMinor).toBe(0);
  });

  it('rejects invalid input', () => {
    expect(() => redeemLoyaltyPoints(-1, 100, rule)).toThrow();
    expect(() => redeemLoyaltyPoints(1, 1.5, rule)).toThrow();
    expect(() => redeemLoyaltyPoints(1, 100, { pointValueMinor: 0 })).toThrow();
    expect(() => redeemLoyaltyPoints(1, 100, { ...rule, minPoints: 0 })).toThrow();
    expect(() => redeemLoyaltyPoints(1, 100, rule, -2)).toThrow();
  });
});
