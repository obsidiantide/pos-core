import { describe, it, expect } from 'vitest';
import { Cart } from '../src/cart.js';

function cartWith(quantity: number): Cart {
  const cart = new Cart();
  cart.addItem({ id: 'tea', name: 'Tea', priceMinor: 300, quantity });
  cart.addItem({ id: 'cake', name: 'Cake', priceMinor: 700 });
  return cart;
}

const promo = {
  id: 'b2g1',
  name: 'Buy 2 get 1',
  type: 'buyXGetY' as const,
  value: 0,
  targetItemId: 'tea',
  buyQty: 2,
  getQty: 1,
};

describe('Cart buy-X-get-Y discount', () => {
  it('makes the free units of the target item discounted', () => {
    const cart = cartWith(3);
    cart.applyDiscount(promo);
    expect(cart.getDiscountTotalMinor()).toBe(300);
    expect(cart.getTotalMinor()).toBe(3 * 300 + 700 - 300);
  });

  it('gives nothing when the bundle is incomplete', () => {
    const cart = cartWith(2);
    cart.applyDiscount(promo);
    expect(cart.getDiscountTotalMinor()).toBe(0);
  });

  it('counts several complete bundles', () => {
    const cart = cartWith(7);
    cart.applyDiscount(promo);
    expect(cart.getDiscountTotalMinor()).toBe(600);
  });

  it('is removed together with its target item', () => {
    const cart = cartWith(3);
    cart.applyDiscount(promo);
    cart.removeItem('tea');
    expect(cart.getDiscounts()).toEqual([]);
  });

  it('combines with a cart-level percentage discount on the remainder', () => {
    const cart = cartWith(3);
    cart.applyDiscount(promo);
    cart.applyDiscount({ id: 'p', name: '10%', type: 'percentage', value: 10 });
    // subtotal 1600, free tea 300, remaining 1300 -> 130 off
    expect(cart.getDiscountTotalMinor()).toBe(430);
  });

  it('reduces the taxable base of the target item', () => {
    const cart = new Cart();
    cart.addTaxRate({ id: 'vat', name: 'VAT', ratePercent: 10, isInclusive: false });
    cart.setDefaultTaxRateId('vat');
    cart.addItem({ id: 'tea', name: 'Tea', priceMinor: 1000, quantity: 3 });
    cart.applyDiscount({ ...promo, buyQty: 2, getQty: 1 });
    // net 2000, tax 200
    expect(cart.getTotalMinor()).toBe(2200);
  });

  it('survives a snapshot round trip', () => {
    const cart = cartWith(3);
    cart.applyDiscount(promo);
    const restored = Cart.fromJSON(JSON.parse(JSON.stringify(cart)));
    expect(restored.getDiscountTotalMinor()).toBe(300);
  });

  it('validates its configuration', () => {
    const cart = cartWith(3);
    expect(() => cart.applyDiscount({ ...promo, targetItemId: undefined })).toThrow('target item');
    expect(() => cart.applyDiscount({ ...promo, buyQty: 0 })).toThrow('Buy quantity');
    expect(() => cart.applyDiscount({ ...promo, getQty: 1.5 })).toThrow('Get quantity');
    expect(() => cart.applyDiscount({ ...promo, buyQty: undefined })).toThrow('Buy quantity');
    expect(cart.getDiscounts()).toEqual([]);
  });
});
