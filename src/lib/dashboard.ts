import { supabaseAdmin as supabase } from "./supabaseAdmin";
import { fetchAllRows } from "./adminData";
import { buildCustomers, type AccountRow } from "./customers";
import type { OrderRow } from "./orders";
import { isRevenueOrder, sumRevenue } from "./revenue";
import { normalizeOrderStatus, normalizePaymentStatus, type OrderStatusKey } from "./orderStatus";

// Everything on the dashboard is computed from real rows. The pure functions
// below take plain data so they can be unit-tested without a database.

export interface DashboardData {
  orders: OrderRow[];
  productCount: number;
  customerCount: number;
  lowStock: { id: string; name: string; stock_quantity: number; image: string | null }[];
  bestSellers: BestSeller[];
}

export interface BestSeller {
  key: string;
  name: string;
  image: string | null;
  quantity: number;
  revenue: number;
}

const ORDER_COLUMNS =
  "id, order_number, user_id, customer_name, customer_email, customer_phone, total, status, payment_status, payment_method, created_at";
export const LOW_STOCK_THRESHOLD = 5;

export async function getLowStockProducts() {
  const { data, error } = await supabase
    .from("products")
    .select("id, name, stock_quantity, image")
    .lte("stock_quantity", LOW_STOCK_THRESHOLD)
    .order("stock_quantity", { ascending: true });

  if (error) throw error;

  return data || [];
}
export async function loadDashboardData(lowStockThreshold: number): Promise<DashboardData> {
  const [orders, accounts, productsHead, lowStockRes, items] = await Promise.all([
    fetchAllRows<OrderRow>((from, to) =>
      supabase
        .from("orders")
        .select(ORDER_COLUMNS)
        .order("created_at", { ascending: false })
        .range(from, to)
    ),
    fetchAllRows<AccountRow>((from, to) =>
  supabase
    .from("customers")
    .select("id, auth_id, email, role, full_name, phone")
    .range(from, to)
),
    supabase.from("products").select("*", { count: "exact", head: true }),
    supabase
      .from("products")
      .select("id, name, stock_quantity, image")
      .lte("stock_quantity", lowStockThreshold)
      .order("stock_quantity", { ascending: true })
      .limit(5),
    fetchAllRows<{
      order_id: string;
      product_id: string | null;
      product_name: string;
      quantity: number;
      total: number | string;
    }>((from, to) =>
      supabase
        .from("order_items")
        .select("order_id, product_id, product_name, quantity, total")
        .range(from, to)
    ).catch(() => []), // best sellers are optional; never block the dashboard
  ]);

  if (productsHead.error) throw productsHead.error;
  if (lowStockRes.error) throw lowStockRes.error;

  const activeOrderIds = new Set(
    orders.filter((o) => normalizeOrderStatus(o.status) !== "cancelled").map((o) => o.id)
  );

  const top = computeBestSellers(items, activeOrderIds, 5);

  // Attach product images for the top sellers (one small query).
  const ids = top.map((t) => t.key).filter((k) => !k.startsWith("name:"));
  if (ids.length) {
    const { data } = await supabase.from("products").select("id, image").in("id", ids);
    const imageById = new Map<string, string | null>(
      (data || []).map((p: { id: string; image: string | null }) => [p.id, p.image] as [string, string | null])
    );
    top.forEach((t) => (t.image = imageById.get(t.key) ?? null));
  }

  return {
    orders,
    productCount: productsHead.count || 0,
    customerCount: buildCustomers(accounts as AccountRow[], orders).length,
    lowStock: (lowStockRes.data || []) as DashboardData["lowStock"],
    bestSellers: top,
  };
}

// ---------------------------------------------------------------- pure logic

export function computeBestSellers(
  items: { order_id: string; product_id: string | null; product_name: string; quantity: number; total: number | string }[],
  activeOrderIds: Set<string>,
  limit = 5
): BestSeller[] {
  const map = new Map<string, BestSeller>();
  items.forEach((it) => {
    if (!activeOrderIds.has(it.order_id)) return; // ignore cancelled orders
    const key = it.product_id ?? `name:${it.product_name}`;
    const cur = map.get(key) ?? { key, name: it.product_name, image: null, quantity: 0, revenue: 0 };
    cur.quantity += Number(it.quantity) || 0;
    cur.revenue += Number(it.total) || 0;
    map.set(key, cur);
  });
  return [...map.values()].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, limit);
}

export function statusCounts(orders: OrderRow[]): Record<OrderStatusKey, number> {
  const counts: Record<OrderStatusKey, number> = {
    pending: 0,
    "out for delivery": 0,
    delivered: 0,
    cancelled: 0,
  };
  orders.forEach((o) => {
    counts[normalizeOrderStatus(o.status)]++;
  });
  return counts;
}
export async function getOrderStatusCounts(): Promise<Record<OrderStatusKey, number>> {
  const orders = await fetchAllRows<OrderRow>((from, to) =>
    supabase
      .from("orders")
      .select(ORDER_COLUMNS)
      .range(from, to)
  );

  return statusCounts(orders);
}
export async function getPendingPaymentOrders(limit = 6) {
  const orders = await fetchAllRows<OrderRow>((from, to) =>
    supabase
      .from("orders")
      .select(ORDER_COLUMNS)
      .range(from, to)
  );

  return awaitingPayment(orders).slice(0, limit);
}
export async function getRecentOrders(limit = 6): Promise<OrderRow[]> {
  const orders = await fetchAllRows<OrderRow>((from, to) =>
    supabase
      .from("orders")
      .select(ORDER_COLUMNS)
      .order("created_at", { ascending: false })
      .range(from, to)
  );

  return orders.slice(0, limit);
}
export function awaitingPayment(orders: OrderRow[]): OrderRow[] {
  return orders.filter(
    (o) => normalizePaymentStatus(o.payment_status) !== "paid" && normalizeOrderStatus(o.status) !== "cancelled"
  );
}

export function computeKpis(orders: OrderRow[]) {
  const counts = statusCounts(orders);
  return {
    revenue: sumRevenue(orders),
    totalOrders: orders.length,
    pending: counts.pending,
    delivered: counts.delivered,
    cancelled: counts.cancelled,
    awaitingPayment: awaitingPayment(orders).length,
  };
}

function sameLocalDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Paid revenue for today / last 7 days / this month, in the viewer's local time. */
export function salesOverview(orders: OrderRow[], now = new Date()) {
  let today = 0, week = 0, month = 0, ordersToday = 0;
  const weekAgo = now.getTime() - 7 * 86400000;
  orders.forEach((o) => {
    const d = new Date(o.created_at);
    const rev = isRevenueOrder(o) ? Number(o.total) || 0 : 0;
    if (sameLocalDay(d, now)) {
      today += rev;
      ordersToday++;
    }
    if (d.getTime() >= weekAgo && d.getTime() <= now.getTime()) week += rev;
    if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) month += rev;
  });
  return { today, week, month, ordersToday };
}
export async function getSalesOverview() {
  const orders = await fetchAllRows<OrderRow>((from, to) =>
    supabase
      .from("orders")
      .select(ORDER_COLUMNS)
      .range(from, to)
  );

  return salesOverview(orders);
}
export type RevenueRange = "7d" | "30d" | "3m" | "6m" | "1y";
export interface RevenuePoint { label: string; revenue: number }

/**
 * Revenue over time. Empty periods are included as zero so the chart shows
 * the real shape of sales instead of joining the dots between busy days.
 * 7d/30d: daily, 3m: weekly, 6m/1y: monthly (calendar months).
 */
export function revenueSeries(orders: OrderRow[], range: RevenueRange, now = new Date()): RevenuePoint[] {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = startOfDay(now);
  const fmtDay = (d: Date) => d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  const fmtMonth = (d: Date) => d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });

  type Bucket = { start: Date; end: Date; label: string; revenue: number };
  const buckets: Bucket[] = [];

  if (range === "7d" || range === "30d") {
    const days = range === "7d" ? 7 : 30;
    for (let i = days - 1; i >= 0; i--) {
      const start = new Date(today); start.setDate(start.getDate() - i);
      const end = new Date(start); end.setDate(end.getDate() + 1);
      buckets.push({ start, end, label: fmtDay(start), revenue: 0 });
    }
  } else if (range === "3m") {
    for (let i = 12; i >= 0; i--) {
      const start = new Date(today); start.setDate(start.getDate() - i * 7 - 6);
      const end = new Date(start); end.setDate(end.getDate() + 7);
      buckets.push({ start, end, label: `${fmtDay(start)}`, revenue: 0 });
    }
  } else {
    const months = range === "6m" ? 6 : 12;
    for (let i = months - 1; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      buckets.push({ start, end, label: fmtMonth(start), revenue: 0 });
    }
  }

  orders.forEach((o) => {
    if (!isRevenueOrder(o)) return;
    const t = new Date(o.created_at).getTime();
    const b = buckets.find((x) => t >= x.start.getTime() && t < x.end.getTime());
    if (b) b.revenue += Number(o.total) || 0;
  });

  return buckets.map((b) => ({ label: b.label, revenue: b.revenue }));
}
