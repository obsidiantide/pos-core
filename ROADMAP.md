# Roadmap

## Core Features
- [x] Refund allocation across original tenders (`planRefund`)
- [x] Refund / return engine: restocking and return lines (`planReturn`)
- [x] Tip support in `PaymentSession` (`setTipMinor`, `setTipPercent`)
- [x] Buy-X-get-Y calculation helper (`calculateBuyXGetYDiscount`)
- [x] Wire Buy-X-get-Y into `Cart` as a discount type (`buyXGetY`)
- [x] Per-item price override with reason code (`overridePrice`, `clearPriceOverride`)
- [x] Bill splitting helpers (`splitEvenly`, `splitByWeights`)
- [x] Loyalty points earn/redeem calculator (`calculateLoyaltyPoints`, `redeemLoyaltyPoints`)
- [x] Cash change breakdown into denominations (`breakDownChange`)
- [x] Service charge (percent / fixed) as a cart-level fee with tax treatment (`setServiceCharge`)
- [x] Rounding-aware tip and service charge allocation across split bills (`allocateSplitCharges`)

## Test Coverage
- [x] Cart discount cleanup, tax rates, payment session and quantity validation
- [x] Invariant tests for `roundCashAmount` (multiples, idempotence, symmetry)
- [x] Tests for mixed inclusive/exclusive tax combined with item discounts

## Architecture & Refactoring
- [x] Extract shared minor-unit validation helpers (`assertPositiveInteger`)
- [x] Split `Cart.getTaxSummary` into smaller pure functions
- [x] Export a serializable cart snapshot (`toJSON` / `fromJSON`)

## Performance & Polish
- [x] Ship ESM and CJS builds with type declarations (`dist/esm`, `dist/cjs`)
- [x] Document the public API with examples in the README (quick start and payment sessions)
- [x] Smoke test that loads both the ESM and CJS builds after `npm run build` (`npm run smoke`)
