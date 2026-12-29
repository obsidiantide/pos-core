import { describe, expect, it } from 'vitest';
import { Cart } from '../src/cart.js';

function buildCart(inclusive = false): Cart {
  const cart = new Cart();
  cart.addTaxRate({ id: 'vat', name: 'VAT', ratePercent: 18, isInclusive: inclusive });
  cart.setDefaultTaxRateId('vat');
  cart.addItem({ id: 'a', name: 'Pasta', priceMinor: 5000 });
  cart.addItem({ id: 'b', name: 'Wine', priceMinor: 5000 });
  return cart;
}

describe('Cart service charge', () => {
  it('has no service charge by default', () => {
    const cart = buildCart();
    expect(cart.getServiceCharge()).toBeUndefined();
    expect(cart.getServiceChargeMinor()).toBe(0);
    expect(cart.getTotalMinor()).toBe(11800);
  });

  it('adds a non-taxable percentage charge to the total without extra tax', () => {
    const cart = buildCart();
    cart.setServiceCharge({ type: 'percentage', value: 10 });
    expect(cart.getServiceChargeMinor()).toBe(1000);
    expect(cart.getTaxSummary().totalTaxMinor).toBe(1800);
    expect(cart.getTotalMinor()).toBe(10000 + 1000 + 1800);
  });

  it('taxes a taxable charge at the default rate', () => {
    const cart = buildCart();
    cart.setServiceCharge({ type: 'percentage', value: 10, taxable: true });
    const summary = cart.getTaxSummary();
    expect(summary.breakdown).toHaveLength(1);
    expect(summary.breakdown[0].taxableBaseMinor).toBe(11000);
    expect(summary.exclusiveTaxMinor).toBe(1980);
    expect(cart.getTotalMinor()).toBe(11000 + 1980);
  });

  it('keeps an inclusive tax inside the charge instead of adding it', () => {
    const cart = buildCart(true);
    cart.setServiceCharge({ type: 'fixed', value: 1000, taxable: true });
    const summary = cart.getTaxSummary();
    expect(summary.inclusiveTaxMinor).toBe(763 + 763 + 153);
    expect(summary.exclusiveTaxMinor).toBe(0);
    expect(cart.getTotalMinor()).toBe(11000);
  });

  it('calculates a percentage charge on the amount after discounts', () => {
    const cart = buildCart();
    cart.applyDiscount({ id: 'd', name: '20%', type: 'percentage', value: 20 });
    cart.setServiceCharge({ type: 'percentage', value: 10 });
    expect(cart.getServiceChargeMinor()).toBe(800);
  });

  it('does not charge an empty cart, even with a fixed fee', () => {
    const cart = new Cart();
    cart.setServiceCharge({ type: 'fixed', value: 500 });
    expect(cart.getServiceChargeMinor()).toBe(0);
    expect(cart.getTotalMinor()).toBe(0);
  });

  it('can be cleared and validates input', () => {
    const cart = buildCart();
    cart.setServiceCharge({ type: 'fixed', value: 500 });
    cart.setServiceCharge();
    expect(cart.getServiceChargeMinor()).toBe(0);
    expect(() => cart.setServiceCharge({ type: 'percentage', value: 150 })).toThrow();
  });

  it('survives a snapshot round trip', () => {
    const cart = buildCart();
    cart.setServiceCharge({ type: 'percentage', value: 12.5, taxable: true });
    const restored = Cart.fromJSON(JSON.parse(JSON.stringify(cart)));
    expect(restored.getServiceCharge()).toEqual({ type: 'percentage', value: 12.5, taxable: true });
    expect(restored.getTotalMinor()).toBe(cart.getTotalMinor());
  });
});
