import { supabaseAdmin as supabase } from "./supabaseAdmin";
import { errorMessage } from "./adminData";
import type { ResolvedRange } from "./analyticsRange";
export interface WindowMetrics {
  orders: number; revenue: number; aov: number; customers: number;
  repeat_customers: number; repeat_rate: number; clv: number; avg_orders_per_customer: number;
}
export interface OverviewData { current: WindowMetrics; previous: WindowMetrics | null }

export interface CustomerRank {
  rank: number; name: string; email: string | null; lifetime_spend: number;
  lifetime_orders: number; period_spend: number; period_orders: number; last_order_at: string;
}
export type SegmentKey = "one_time" | "repeat" | "vip" | "inactive";
export interface SegmentRow { segment: SegmentKey; customers: number; revenue: number }
export interface RetentionData {
  active_customers: number; new_customers: number; returning_customers: number;
  previous_customers: number; retained_customers: number; retention_available: boolean;
  new_customer_revenue: number; returning_customer_revenue: number; avg_repeat_gap_days: number | null;
}
export interface CustomersData {
  as_of: string; top_value: CustomerRank[]; least_value: CustomerRank[];
  most_frequent: CustomerRank[]; segments: SegmentRow[]; vip_threshold: number; retention: RetentionData;
}

export interface CatalogueProduct { rank?: number; name: string; category: string; price: number; stock: number | null }
export interface RevenueUnitsRow { name: string; category: string; units: number; revenue: number }
export interface ZeroSalesItem { name: string; category: string; price: number; stock: number | null; last_sold_at: string | null }
export interface DecliningRow {
  name: string; category: string; prev_units: number; curr_units: number; drop_units: number;
  prev_revenue: number; curr_revenue: number; change_pct: number | null;
}
export interface ComparisonRow { name: string; curr_units: number; prev_units: number; curr_revenue: number; prev_revenue: number }
export interface CategoryRow {
  category: string; revenue: number; units: number; orders: number;
  avg_unit_price: number | null; share_pct: number | null; prev_revenue: number;
}
export interface ProductsData {
  comparison_available: boolean;
  catalogue: {
    count: number; avg_price: number | null; most_expensive: CatalogueProduct | null;
    least_expensive: CatalogueProduct | null; highest: CatalogueProduct[]; lowest: CatalogueProduct[];
  };
  revenue_vs_units: RevenueUnitsRow[];
  zero_sales: { count: number; items: ZeroSalesItem[] };
  declining: DecliningRow[]; comparison: ComparisonRow[]; categories: CategoryRow[];
  category_total_revenue: number;
}export interface WeekdayRow { dow: number; label: string; revenue: number; orders: number }
export interface MonthRow { month: string; revenue: number; orders: number }
export interface AovMethodRow {
  method: string; current_aov: number | null; current_orders: number;
  previous_aov: number | null; previous_orders: number;
}
export interface PeakDay { date: string; weekday: string; revenue: number; orders: number }
export interface SalesData {
  total_orders: number; weekday: WeekdayRow[]; monthly: MonthRow[];
  aov_by_method: AovMethodRow[]; peak_days: PeakDay[];
  patterns: {
    orders_per_customer: { bucket: string; customers: number }[];
    avg_items_per_order: number | null; repeat_order_share_pct: number | null;
  };
}
function rangeArgs(r: ResolvedRange) {
  return { p_from: r.from, p_to: r.to, p_prev_from: r.prevFrom, p_prev_to: r.prevTo };
}
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    const code = (error as { code?: string }).code;
    if (code === "PGRST202" || /could not find the function/i.test(error.message ?? "")) {
      throw new Error("The analytics database functions are not installed yet. Apply supabase/migrations/20261213_admin_analytics.sql to your Supabase project.");
    }
    throw new Error(errorMessage(error, "Failed to load analytics."));
  }
  return data as T;
}
export const getOverview = (r: ResolvedRange) =>
  rpc<OverviewData>("admin_analytics_overview", rangeArgs(r));
export const getCustomerAnalytics = (r: ResolvedRange) =>
  rpc<CustomersData>("admin_analytics_customers", { ...rangeArgs(r), p_limit: 10 });
export const getProductAnalytics = (r: ResolvedRange) =>
  rpc<ProductsData>("admin_analytics_products", { ...rangeArgs(r), p_limit: 10 });
export const getSalesAnalytics = (r: ResolvedRange) =>
  rpc<SalesData>("admin_analytics_sales", rangeArgs(r));
export function pctChange(current: number, previous: number | null | undefined): number | null {
  if (previous == null || previous === 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}
export function compactINR(v: number): string {
  const n = Math.abs(v), sign = v < 0 ? "-" : "";
  if (n >= 10000000) return `${sign}₹${Math.round(n / 100000) / 100}Cr`;
  if (n >= 100000) return `${sign}₹${Math.round(n / 1000) / 100}L`;
  if (n >= 1000) return `${sign}₹${Math.round(n / 100) / 10}k`;
  return `${sign}₹${Math.round(n)}`;
}
export function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, Math.max(1, max - 1))}…` : value;
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function monthLabel(ym: string): string {
  const [year, month] = ym.split("-").map(Number);
  return `${MONTHS[(month || 1) - 1]} ${String(year).slice(2)}`;
}
export const SEGMENT_META: Record<SegmentKey, { label: string; description: string }> = {
  one_time: { label: "One-time", description: "Exactly one paid order" },
  repeat: { label: "Repeat", description: "Two or more paid orders" },
  vip: { label: "VIP", description: "Two or more orders and top 10% by lifetime spend" },
  inactive: { label: "Inactive", description: "No paid order in the last 90 days" },
};
