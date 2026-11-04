// Single source of truth for what counts as "revenue" across the dashboard.
//
// Rule (unchanged from the original): an order contributes to revenue ONLY
// when payment has actually been received AND the order has not been
// cancelled. Revenue is always recomputed from current order state, so a
// cancelled paid order stops counting without any special "undo" logic.
//
// The comparison now goes through the shared normalisers so "Order Received",
// "Cancelled", "paid" etc. are all understood.

import { normalizeOrderStatus, normalizePaymentStatus } from "./orderStatus";

export const PAID_STATUS = "Paid";
export const CANCELLED_STATUS = "cancelled";

export interface RevenueOrderLike {
  total: number | string;
  payment_status?: string | null;
  status?: string | null;
}

export function isRevenueOrder(order: RevenueOrderLike): boolean {
  return (
    normalizePaymentStatus(order.payment_status) === "paid" &&
    normalizeOrderStatus(order.status) !== "cancelled"
  );
}

export function getOrderRevenue(order: RevenueOrderLike): number {
  return isRevenueOrder(order) ? Number(order.total) || 0 : 0;
}

export function sumRevenue(orders: RevenueOrderLike[]): number {
  return orders.reduce((sum, o) => sum + getOrderRevenue(o), 0);
}
