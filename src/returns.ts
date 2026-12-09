import type { CartItem } from './cart.js';
import { assertPositiveInteger } from './validation.js';

export interface ReturnLineRequest {
  /** Id of the cart item being returned */
  itemId: string;
  /** Units returned (positive integer) */
  quantity: number;
  /** Whether the returned units go back to stock (false for damaged goods) */
  restock?: boolean;
}

export interface ReturnLine {
  itemId: string;
  name: string;
  quantity: number;
  /** Refund for this line in minor units (unit price * quantity, before cart-level discounts) */
  refundMinor: number;
  restock: boolean;
}

export interface ReturnPlan {
  lines: ReturnLine[];
  /** Sum of line refunds in minor units */
  totalRefundMinor: number;
  /** Units to add back to inventory, per item id */
  restockQuantities: Record<string, number>;
}

export interface PlanReturnOptions {
  /** Units already returned per item id (earlier partial returns) */
  alreadyReturned?: Record<string, number>;
}

/**
 * Builds a return plan for items of an original sale.
 *
 * Each requested line is validated against the quantity sold minus the quantity
 * already returned, so an item can never be returned more times than it was bought.
 * Lines for the same item are merged before validation.
 *
 * @param soldItems Items of the original sale
 * @param requests Lines the customer wants to return
 */
export function planReturn(
  soldItems: readonly CartItem[],
  requests: readonly ReturnLineRequest[],
  options: PlanReturnOptions = {}
): ReturnPlan {
  const returned = options.alreadyReturned ?? {};
  const byId = new Map(soldItems.map((item) => [item.id, item]));
  const merged = new Map<string, { quantity: number; restock: boolean }>();

  for (const req of requests) {
    assertPositiveInteger(req.quantity, `Return quantity for ${req.itemId} must be a positive integer`);
    if (!byId.has(req.itemId)) {
      throw new Error(`Item ${req.itemId} was not part of the original sale`);
    }
    const restock = req.restock ?? true;
    const key = `${req.itemId}|${restock}`;
    const prev = merged.get(key);
    merged.set(key, { quantity: (prev?.quantity ?? 0) + req.quantity, restock });
  }

  const requestedPerItem = new Map<string, number>();
  const lines: ReturnLine[] = [];
  const restockQuantities: Record<string, number> = {};
  let totalRefundMinor = 0;

  for (const [key, { quantity, restock }] of merged) {
    const itemId = key.slice(0, key.lastIndexOf('|'));
    const item = byId.get(itemId)!;
    const total = (requestedPerItem.get(itemId) ?? 0) + quantity;
    requestedPerItem.set(itemId, total);
    const available = item.quantity - (returned[itemId] ?? 0);
    if (total > available) {
      throw new Error(`Cannot return ${total} of ${itemId}: only ${Math.max(0, available)} left to return`);
    }
    const refundMinor = item.priceMinor * quantity;
    lines.push({ itemId, name: item.name, quantity, refundMinor, restock });
    totalRefundMinor += refundMinor;
    if (restock) restockQuantities[itemId] = (restockQuantities[itemId] ?? 0) + quantity;
  }

  return { lines, totalRefundMinor, restockQuantities };
}
