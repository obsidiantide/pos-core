# pos-core

A dependency-free, headless core engine for Point-of-Sale (POS) systems, decoupled from UI.

## Features
- Shopping cart logic
- Discount engine (percentage, fixed amount, item and cart level)
- Tax calculation engine (inclusive and exclusive rates, item and cart discount apportioning, fiscal breakdown)
- Payment session engine (split tenders, change calculation, and cash rounding)
- Robust monetary math using minor units (cents/qəpik)
- Zero dependencies
- Fully typed (TypeScript)

## Installation
```bash
npm install @mister-robot-cat/pos-core
```

The package ships both ESM (`import`) and CommonJS (`require`) builds with type declarations.

## Quick start
All amounts are integers in minor units (1520 = 15.20).

```ts
import { Cart } from '@mister-robot-cat/pos-core';

const cart = new Cart();
cart.addItem({ id: 'latte', name: 'Latte', priceMinor: 450, quantity: 2 });
cart.addItem({ id: 'cake', name: 'Cheesecake', priceMinor: 620 });
cart.getTotalMinor(); // 1520

// Payment session with 5-minor-unit cash rounding and a 10% tip
const session = cart.createPaymentSession({ cashRounding: { intervalMinor: 5 } });
session.setTipPercent(10); // tip = 152, total due = 1672

session.addTender({ method: 'card', amountMinor: 1000 });
session.addCashTender(1000); // applies the remaining 672, change 328

session.getSummary().status; // 'paid'
```

### Payment sessions
- Split tenders across `cash`, `card`, `gift_card`, `voucher` and `other`.
- Cash tenders compute change; non-cash tenders cannot exceed the balance unless `allowNonCashOverpayment` is set.
- `cashRounding` rounds the bill to the given interval (`nearest`, `up` or `down`); the adjustment is reported in `cashRoundingAdjustmentMinor`.
- Tips (`setTipMinor` / `setTipPercent`) are added on top of the rounded bill and are never rounded.

### Discounts
- `percentage` discounts take a value from 0 to 100 and may be capped with `maxDiscountMinor`; `fixed` discounts take an amount in minor units.
- Set `targetItemId` to apply a discount to a single line; item discounts are applied first, cart-level discounts then apply to the remaining balance.
- `calculateBuyXGetYDiscount(unitPriceMinor, quantity, buyQty, getQty)` returns the value of the free units for a "buy X, get Y free" promotion:

```ts
import { calculateBuyXGetYDiscount } from '@mister-robot-cat/pos-core';

calculateBuyXGetYDiscount(500, 3, 2, 1); // 500 - buy 2, the third is free
calculateBuyXGetYDiscount(500, 5, 2, 1); // 500 - one complete bundle, the partial one pays in full
```

### Refunds
`planRefund(tenders, refundMinor, { alreadyRefundedMinor })` splits a refund across the tenders of the original sale, most recent first. Each tender returns at most what it contributed to the bill (change handed back is never refunded) minus earlier partial refunds; anything that cannot be placed is reported as `unallocatedMinor`:

```ts
import { planRefund } from '@mister-robot-cat/pos-core';

const { allocations, unallocatedMinor } = planRefund(summary.tenders, 4000);
// [{ tenderId: 't2', method: 'card', amountMinor: 2000 }, { tenderId: 't1', method: 'cash', amountMinor: 2000 }]
```

### Returns
`planReturn(soldItems, requests, { alreadyReturned })` validates return lines against what was sold (minus earlier returns), computes the refund per line and the quantities to put back in stock. Pass `restock: false` for damaged goods: they are refunded but not restocked.

```ts
import { planReturn } from '@mister-robot-cat/pos-core';

const plan = planReturn(cart.getItems(), [
  { itemId: 'coffee', quantity: 2 },
  { itemId: 'cake', quantity: 1, restock: false },
]);
// plan.totalRefundMinor, plan.restockQuantities -> { coffee: 2 }
```

The refund total can then be passed to `planRefund` to split it across tenders.

### Splitting a bill
`splitEvenly(totalMinor, parts)` and `splitByWeights(totalMinor, weights)` divide an amount into shares that always sum exactly to the total (largest-remainder method, no lost cents):

```ts
import { splitEvenly, splitByWeights } from '@mister-robot-cat/pos-core';

splitEvenly(1000, 3);          // [334, 333, 333]
splitByWeights(1000, [1, 1, 2]); // [250, 250, 500]
```

`allocateSplitCharges(shares, { tipMinor, serviceChargeMinor })` then spreads a tip and a service charge over the shares proportionally; the allocated amounts always add up exactly:

```ts
import { allocateSplitCharges } from '@mister-robot-cat/pos-core';

allocateSplitCharges([1000, 3000], { tipMinor: 400 });
// [{ shareMinor: 1000, tipMinor: 100, serviceChargeMinor: 0, totalMinor: 1100 },
//  { shareMinor: 3000, tipMinor: 300, serviceChargeMinor: 0, totalMinor: 3300 }]
```

### Loyalty points
`calculateLoyaltyPoints(eligibleMinor, { points, perMinor })` awards points per full spend block, and `redeemLoyaltyPoints(balance, billMinor, { pointValueMinor, minPoints }, requestedPoints?)` turns points into a discount that never exceeds the bill or the balance:

```ts
import { calculateLoyaltyPoints, redeemLoyaltyPoints } from '@mister-robot-cat/pos-core';

calculateLoyaltyPoints(1999, { points: 1, perMinor: 100 }); // 19
redeemLoyaltyPoints(500, 255, { pointValueMinor: 10 });
// { pointsUsed: 25, discountMinor: 250, remainingPoints: 475 }
```

### Cash change breakdown
`breakDownChange(changeMinor, denominationsMinor)` splits change into notes and coins, largest first. Anything the denominations cannot cover is returned as `remainderMinor`:

```ts
import { breakDownChange } from '@mister-robot-cat/pos-core';

breakDownChange(1730, [1000, 500, 100, 50, 10]);
// { counts: [{ denominationMinor: 1000, count: 1 }, { denominationMinor: 500, count: 1 },
//            { denominationMinor: 100, count: 2 }, { denominationMinor: 10, count: 3 }],
//   remainderMinor: 0 }
```

### Service charge
`cart.setServiceCharge({ type, value, taxable })` adds a cart-level fee, either a percentage of the amount after discounts or a fixed amount in minor units. With `taxable: true` the charge is taxed at the cart's default tax rate. Call it without arguments to clear the fee. The charge is included in `getTotalMinor()` and in cart snapshots:

```ts
import { Cart } from '@mister-robot-cat/pos-core';

const cart = new Cart();
cart.addTaxRate({ id: 'vat', name: 'VAT', ratePercent: 18 });
cart.setDefaultTaxRateId('vat');
cart.addItem({ id: 'pasta', name: 'Pasta', priceMinor: 10000 });

cart.setServiceCharge({ type: 'percentage', value: 10, taxable: true });
cart.getServiceChargeMinor(); // 1000
cart.getTotalMinor();         // 10000 + 1000 + 1980 tax = 12980
```
