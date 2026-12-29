import { Discount, calculateBuyXGetYDiscount, calculateDiscountAmount } from './discount.js';
import { TaxRate, TaxSummary, TaxLineBreakdown, apportionTaxableBase, calculateTaxAmount, summarizeTaxBreakdown } from './tax.js';
import { assertNonNegativeInteger, assertPositiveInteger } from './validation.js';
import { ServiceCharge, assertValidServiceCharge, calculateServiceCharge } from './service-charge.js';
import { PaymentSession, PaymentSessionOptions } from './payment.js';

export interface CartItem {
  id: string;
  name: string;
  priceMinor: number; // Price in minor units (e.g., cents, qəpik)
  quantity: number;
  taxRateId?: string; // Optional tax rate ID specific to this item
  priceOverride?: PriceOverride; // Set when the price was changed manually
}

export interface PriceOverride {
  originalPriceMinor: number;
  reasonCode: string;
}

export interface CartSnapshot {
  items: CartItem[];
  discounts: Discount[];
  taxRates: TaxRate[];
  defaultTaxRateId?: string;
  serviceCharge?: ServiceCharge;
}

export class Cart {
  private items: Map<string, CartItem> = new Map();
  private discounts: Map<string, Discount> = new Map();
  private taxRates: Map<string, TaxRate> = new Map();
  private defaultTaxRateId?: string;
  private serviceCharge?: ServiceCharge;

  /**
   * Adds an item to the cart or increments its quantity if it already exists.
   */
  addItem(item: Omit<CartItem, 'quantity'> & { quantity?: number }): void {
    const existing = this.items.get(item.id);
    const quantity = item.quantity ?? 1;

    assertPositiveInteger(quantity, 'Item quantity must be a positive integer');
    assertNonNegativeInteger(item.priceMinor, 'Item price must be a non-negative integer in minor units');

    if (existing) {
      existing.quantity += quantity;
      if (item.taxRateId !== undefined) {
        existing.taxRateId = item.taxRateId;
      }
    } else {
      this.items.set(item.id, {
        id: item.id,
        name: item.name,
        priceMinor: item.priceMinor,
        quantity,
        taxRateId: item.taxRateId,
      });
    }
  }

  /**
   * Overrides the unit price of an item and records why.
   * The original catalog price is kept so the override can be reverted
   * or audited. Overriding an item again keeps the first original price.
   * @throws if the item is missing, the price is not a non-negative integer
   * in minor units, or the reason code is blank.
   */
  overridePrice(id: string, priceMinor: number, reasonCode: string): void {
    const item = this.items.get(id);
    if (!item) {
      throw new Error(`Item not found: ${id}`);
    }
    assertNonNegativeInteger(priceMinor, 'Item price must be a non-negative integer in minor units');
    const reason = reasonCode.trim();
    if (reason === '') {
      throw new Error('Price override requires a reason code');
    }
    const originalPriceMinor = item.priceOverride?.originalPriceMinor ?? item.priceMinor;
    item.priceMinor = priceMinor;
    item.priceOverride = { originalPriceMinor, reasonCode: reason };
  }

  /**
   * Restores the original price of an overridden item. No-op if not overridden.
   */
  clearPriceOverride(id: string): void {
    const item = this.items.get(id);
    if (!item?.priceOverride) return;
    item.priceMinor = item.priceOverride.originalPriceMinor;
    delete item.priceOverride;
  }

  /**
   * Removes a specific quantity of an item from the cart.
   * If quantity is not provided, removes the item completely.
   */
  removeItem(id: string, quantity?: number): void {
    if (quantity !== undefined) {
      assertPositiveInteger(quantity, 'Removed quantity must be a positive integer');
    }

    const existing = this.items.get(id);
    if (!existing) return;

    if (quantity === undefined || existing.quantity <= quantity) {
      this.items.delete(id);
      for (const [discountId, discount] of this.discounts.entries()) {
        if (discount.targetItemId === id) {
          this.discounts.delete(discountId);
        }
      }
    } else {
      existing.quantity -= quantity;
    }
  }

  /**
   * Clears all items and discounts from the cart.
   */
  clear(): void {
    this.items.clear();
    this.discounts.clear();
  }

  /**
   * Returns a plain, JSON-serializable copy of the cart state.
   */
  toJSON(): CartSnapshot {
    return {
      items: this.getItems().map((item) => ({
        ...item,
        priceOverride: item.priceOverride ? { ...item.priceOverride } : undefined,
      })),
      discounts: this.getDiscounts().map((d) => ({ ...d })),
      taxRates: this.getTaxRates().map((r) => ({ ...r })),
      defaultTaxRateId: this.defaultTaxRateId,
      serviceCharge: this.serviceCharge ? { ...this.serviceCharge } : undefined,
    };
  }

  /**
   * Restores a cart from a snapshot produced by `toJSON`.
   * Item quantities are validated like in `addItem`.
   */
  static fromJSON(snapshot: CartSnapshot): Cart {
    const cart = new Cart();
    snapshot.taxRates.forEach((rate) => cart.addTaxRate({ ...rate }));
    cart.setDefaultTaxRateId(snapshot.defaultTaxRateId);
    snapshot.items.forEach((item) => {
      const { priceOverride, ...rest } = item;
      cart.addItem({ ...rest, priceMinor: priceOverride?.originalPriceMinor ?? rest.priceMinor });
      if (priceOverride) {
        cart.overridePrice(item.id, item.priceMinor, priceOverride.reasonCode);
      }
    });
    snapshot.discounts.forEach((d) => cart.applyDiscount({ ...d }));
    cart.setServiceCharge(snapshot.serviceCharge ? { ...snapshot.serviceCharge } : undefined);
    return cart;
  }

  /**
   * Returns all items in the cart.
   */
  getItems(): CartItem[] {
    return Array.from(this.items.values());
  }

  /**
   * Adds or updates a discount on the cart.
   * Throws if the value is negative or not finite, a percentage exceeds 100,
   * or `maxDiscountMinor` is not a non-negative integer.
   */
  applyDiscount(discount: Discount): void {
    if (discount.type === 'buyXGetY') {
      if (!discount.targetItemId) {
        throw new Error('Buy-X-get-Y discount requires a target item');
      }
      assertPositiveInteger(discount.buyQty as number, 'Buy quantity must be a positive integer');
      assertPositiveInteger(discount.getQty as number, 'Get quantity must be a positive integer');
      this.discounts.set(discount.id, discount);
      return;
    }
    if (!Number.isFinite(discount.value) || discount.value < 0) {
      throw new Error('Discount value must be a non-negative number');
    }
    if (discount.type === 'percentage' && discount.value > 100) {
      throw new Error('Percentage discount cannot exceed 100');
    }
    if (discount.maxDiscountMinor !== undefined) {
      assertNonNegativeInteger(discount.maxDiscountMinor, 'Discount cap must be a non-negative integer in minor units');
    }
    this.discounts.set(discount.id, discount);
  }

  /**
   * Removes a discount by ID.
   */
  removeDiscount(id: string): void {
    this.discounts.delete(id);
  }

  /**
   * Returns all active discounts.
   */
  getDiscounts(): Discount[] {
    return Array.from(this.discounts.values());
  }

  /**
   * Adds or updates a tax rate in the cart.
   */
  addTaxRate(rate: TaxRate): void {
    this.taxRates.set(rate.id, rate);
  }

  /**
   * Removes a tax rate by ID.
   */
  removeTaxRate(id: string): void {
    this.taxRates.delete(id);
    if (this.defaultTaxRateId === id) {
      this.defaultTaxRateId = undefined;
    }
  }

  /**
   * Returns all registered tax rates.
   */
  getTaxRates(): TaxRate[] {
    return Array.from(this.taxRates.values());
  }

  /**
   * Sets the default fallback tax rate ID for items without an explicit taxRateId.
   */
  setDefaultTaxRateId(id?: string): void {
    this.defaultTaxRateId = id;
  }

  /**
   * Returns the current default tax rate ID.
   */
  getDefaultTaxRateId(): string | undefined {
    return this.defaultTaxRateId;
  }

  /**
   * Calculates subtotal of all items before discounts in minor units.
   */
  getSubtotalMinor(): number {
    let subtotal = 0;
    for (const item of this.items.values()) {
      subtotal += item.priceMinor * item.quantity;
    }
    return subtotal;
  }

  private getItemDiscountAmount(item: CartItem, discount: Discount): number {
    const itemTotal = item.priceMinor * item.quantity;
    if (discount.type === 'buyXGetY') {
      const free = calculateBuyXGetYDiscount(item.priceMinor, item.quantity, discount.buyQty as number, discount.getQty as number);
      return Math.min(itemTotal, free);
    }
    return calculateDiscountAmount(itemTotal, discount);
  }

  /**
   * Calculates the total discount amount applied across items and cart.
   */
  getDiscountTotalMinor(): number {
    const subtotal = this.getSubtotalMinor();
    if (subtotal === 0 || this.discounts.size === 0) {
      return 0;
    }

    let totalDiscount = 0;

    // Apply item-specific discounts first
    for (const discount of this.discounts.values()) {
      if (discount.targetItemId) {
        const item = this.items.get(discount.targetItemId);
        if (item) {
          const itemTotal = item.priceMinor * item.quantity;
          totalDiscount += this.getItemDiscountAmount(item, discount);
        }
      }
    }

    // Apply order/cart-level discounts on remaining balance
    const remaining = Math.max(0, subtotal - totalDiscount);
    let cartDiscount = 0;
    for (const discount of this.discounts.values()) {
      if (!discount.targetItemId) {
        cartDiscount += calculateDiscountAmount(remaining, discount);
      }
    }

    totalDiscount += Math.min(remaining, cartDiscount);
    return Math.min(subtotal, totalDiscount);
  }

  /**
   * Sets (or clears, when called without arguments) a cart-level service charge.
   * Throws if the charge definition is invalid.
   */
  setServiceCharge(charge?: ServiceCharge): void {
    if (charge) {
      assertValidServiceCharge(charge);
      this.serviceCharge = { ...charge };
    } else {
      this.serviceCharge = undefined;
    }
  }

  /**
   * Returns the configured service charge, if any.
   */
  getServiceCharge(): ServiceCharge | undefined {
    return this.serviceCharge ? { ...this.serviceCharge } : undefined;
  }

  /**
   * Calculates the service charge in minor units, based on the subtotal after discounts.
   */
  getServiceChargeMinor(): number {
    if (!this.serviceCharge) {
      return 0;
    }
    const base = Math.max(0, this.getSubtotalMinor() - this.getDiscountTotalMinor());
    return calculateServiceCharge(base, this.serviceCharge);
  }

  /**
   * Calculates a full tax breakdown across all cart items,
   * taking into account item-level and order-level discounts.
   */
  getTaxSummary(): TaxSummary {
    const emptySummary: TaxSummary = {
      breakdown: [],
      totalTaxMinor: 0,
      exclusiveTaxMinor: 0,
      inclusiveTaxMinor: 0,
    };

    if (this.items.size === 0) {
      return emptySummary;
    }

    // 1. Calculate item totals and item-level discounts
    interface ItemTaxContext {
      item: CartItem;
      itemTotalMinor: number;
      netAfterItemDiscountMinor: number;
      taxRate?: TaxRate;
    }

    const contexts: ItemTaxContext[] = [];
    let totalNetAfterItemDiscounts = 0;

    for (const item of this.items.values()) {
      const itemTotalMinor = item.priceMinor * item.quantity;
      let itemDiscount = 0;

      for (const discount of this.discounts.values()) {
        if (discount.targetItemId === item.id) {
          itemDiscount += this.getItemDiscountAmount(item, discount);
        }
      }

      const netAfterItemDiscountMinor = Math.max(0, itemTotalMinor - itemDiscount);
      totalNetAfterItemDiscounts += netAfterItemDiscountMinor;

      const rateId = item.taxRateId ?? this.defaultTaxRateId;
      const taxRate = rateId ? this.taxRates.get(rateId) : undefined;

      contexts.push({
        item,
        itemTotalMinor,
        netAfterItemDiscountMinor,
        taxRate,
      });
    }

    // 2. Calculate cart-level discounts
    let cartDiscountTotal = 0;
    for (const discount of this.discounts.values()) {
      if (!discount.targetItemId) {
        cartDiscountTotal += calculateDiscountAmount(totalNetAfterItemDiscounts, discount);
      }
    }
    const effectiveCartDiscount = Math.min(totalNetAfterItemDiscounts, cartDiscountTotal);

    // 3. Apportion cart discounts to items and calculate taxes per rate
    const breakdownMap = new Map<string, TaxLineBreakdown>();
    const addToBreakdown = (taxRate: TaxRate, taxableBaseMinor: number): void => {
      const isInclusive = Boolean(taxRate.isInclusive);
      const taxAmountMinor = calculateTaxAmount(taxableBaseMinor, taxRate.ratePercent, isInclusive);
      const existing = breakdownMap.get(taxRate.id);
      if (existing) {
        existing.taxableBaseMinor += taxableBaseMinor;
        existing.taxAmountMinor += taxAmountMinor;
      } else {
        breakdownMap.set(taxRate.id, {
          taxRateId: taxRate.id,
          name: taxRate.name,
          ratePercent: taxRate.ratePercent,
          isInclusive,
          taxableBaseMinor,
          taxAmountMinor,
        });
      }
    };

    for (const ctx of contexts) {
      if (!ctx.taxRate || ctx.taxRate.ratePercent <= 0) {
        continue;
      }

      const taxableBaseMinor = apportionTaxableBase(
        ctx.netAfterItemDiscountMinor,
        totalNetAfterItemDiscounts,
        effectiveCartDiscount
      );

      if (taxableBaseMinor <= 0) {
        continue;
      }

      addToBreakdown(ctx.taxRate, taxableBaseMinor);
    }

    // Taxable service charge is taxed at the cart's default rate
    const serviceChargeMinor = this.getServiceChargeMinor();
    if (this.serviceCharge?.taxable && serviceChargeMinor > 0 && this.defaultTaxRateId) {
      const defaultRate = this.taxRates.get(this.defaultTaxRateId);
      if (defaultRate && defaultRate.ratePercent > 0) {
        addToBreakdown(defaultRate, serviceChargeMinor);
      }
    }

    return summarizeTaxBreakdown(Array.from(breakdownMap.values()));
  }

  /**
   * Calculates the final total price after discounts, service charge and exclusive taxes in minor units.
   */
  getTotalMinor(): number {
    const subtotal = this.getSubtotalMinor();
    const discount = this.getDiscountTotalMinor();
    const discounted = Math.max(0, subtotal - discount);
    const { exclusiveTaxMinor } = this.getTaxSummary();
    return discounted + this.getServiceChargeMinor() + exclusiveTaxMinor;
  }

  /**
   * Creates a new PaymentSession initialized with the current cart total.
   */
  createPaymentSession(options?: PaymentSessionOptions): PaymentSession {
    return new PaymentSession(this.getTotalMinor(), options);
  }
}
