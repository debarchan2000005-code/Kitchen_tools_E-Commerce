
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
