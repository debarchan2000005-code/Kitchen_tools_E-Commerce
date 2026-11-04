

export type OrderStatusKey =
  | "pending"
  | "out for delivery"
  | "delivered"
  | "cancelled";

export const ORDER_STATUS_OPTIONS: { value: OrderStatusKey; label: string }[] = [
  { value: "pending", label: "Order received" },
  { value: "out for delivery", label: "Out for delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export function normalizeOrderStatus(raw?: string | null): OrderStatusKey {
  const s = (raw ?? "").toString().trim().toLowerCase().replace(/[_-]+/g, " ");
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "delivered" || s === "completed" || s === "complete") return "delivered";
  if (s === "out for delivery" || s === "shipped" || s === "dispatched") {
    return "out for delivery";
  }
  return "pending";
}

export function orderStatusLabel(raw?: string | null): string {
  const key = normalizeOrderStatus(raw);
  return ORDER_STATUS_OPTIONS.find((o) => o.value === key)!.label;
}

export type PaymentStatusKey = "paid" | "unpaid" | "pending";

export function normalizePaymentStatus(raw?: string | null): PaymentStatusKey {
  const s = (raw ?? "").toString().trim().toLowerCase();
  if (s === "paid") return "paid";
  if (s === "pending") return "pending";
  return "unpaid";
}

export const PAYMENT_STATUS_OPTIONS = [
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Unpaid" },
  { value: "pending", label: "Pending" },
] as const;

export function paymentStatusLabel(raw?: string | null): string {
  return PAYMENT_STATUS_OPTIONS.find((o) => o.value === normalizePaymentStatus(raw))!
    .label;
}

export const PAYMENT_STATUS_DB: Record<PaymentStatusKey, string> = {
  paid: "Paid",
  unpaid: "Unpaid",
  pending: "Pending",
};
