import { describe, it, expect } from 'vitest';
import { Cart } from '../src/cart.js';

function cartWithCoffee(): Cart {
  const cart = new Cart();
  cart.addItem({ id: 'a', name: 'Coffee', priceMinor: 500, quantity: 2 });
  return cart;
}

describe('Cart price override', () => {
  it('changes the unit price and records the original price and reason', () => {
    const cart = cartWithCoffee();
    cart.overridePrice('a', 400, 'MANAGER_APPROVED');

    expect(cart.getSubtotalMinor()).toBe(800);
    expect(cart.getItems()[0].priceOverride).toEqual({
      originalPriceMinor: 500,
      reasonCode: 'MANAGER_APPROVED',
    });
  });

  it('keeps the first original price when overridden repeatedly', () => {
    const cart = cartWithCoffee();
    cart.overridePrice('a', 400, 'DAMAGED');
    cart.overridePrice('a', 300, 'EXPIRING');

    expect(cart.getItems()[0].priceOverride).toEqual({
      originalPriceMinor: 500,
      reasonCode: 'EXPIRING',
    });
  });

  it('allows a zero price', () => {
    const cart = cartWithCoffee();
    cart.overridePrice('a', 0, 'COMP');
    expect(cart.getSubtotalMinor()).toBe(0);
  });

  it('rejects unknown items, invalid prices and blank reason codes', () => {
    const cart = cartWithCoffee();
    expect(() => cart.overridePrice('missing', 100, 'X')).toThrow('Item not found');
    expect(() => cart.overridePrice('a', -1, 'X')).toThrow('non-negative integer');
    expect(() => cart.overridePrice('a', 1.5, 'X')).toThrow('non-negative integer');
    expect(() => cart.overridePrice('a', 100, '   ')).toThrow('reason code');
    expect(cart.getSubtotalMinor()).toBe(1000);
  });

  it('restores the original price when the override is cleared', () => {
    const cart = cartWithCoffee();
    cart.overridePrice('a', 100, 'PROMO');
    cart.clearPriceOverride('a');

    expect(cart.getSubtotalMinor()).toBe(1000);
    expect(cart.getItems()[0].priceOverride).toBeUndefined();
    expect(() => cart.clearPriceOverride('a')).not.toThrow();
    expect(() => cart.clearPriceOverride('missing')).not.toThrow();
  });

  it('applies percentage discounts to the overridden price', () => {
    const cart = cartWithCoffee();
    cart.overridePrice('a', 400, 'PROMO');
    cart.applyDiscount({ id: 'd', name: '10%', type: 'percentage', value: 10 });
    expect(cart.getDiscountTotalMinor()).toBe(80);
  });

  it('survives a JSON snapshot round trip', () => {
    const cart = cartWithCoffee();
    cart.overridePrice('a', 400, 'PROMO');
    const restored = Cart.fromJSON(JSON.parse(JSON.stringify(cart)));

    expect(restored.getItems()).toEqual(cart.getItems());
    expect(restored.getSubtotalMinor()).toBe(800);
    restored.clearPriceOverride('a');
    expect(restored.getSubtotalMinor()).toBe(1000);
  });

  it('does not share override objects with the snapshot', () => {
    const cart = cartWithCoffee();
    cart.overridePrice('a', 400, 'PROMO');
    const snap = cart.toJSON();
    snap.items[0].priceOverride!.reasonCode = 'CHANGED';
    expect(cart.getItems()[0].priceOverride!.reasonCode).toBe('PROMO');
  });
});
