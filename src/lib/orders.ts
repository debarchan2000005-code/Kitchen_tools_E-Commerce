import { supabaseAdmin as supabase } from "./supabaseAdmin";
import { fetchAllRows } from "./adminData";
import { PAYMENT_STATUS_DB, type PaymentStatusKey } from "./orderStatus";

export interface OrderRow {
  id: string;
  order_number: string;
  user_id?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  shipping_address?: string | null;
  shipping_city?: string | null;
  shipping_state?: string | null;
  shipping_pincode?: string | null;
  subtotal?: number | string | null;
  shipping_cost?: number | string | null;
  total: number | string;
  status?: string | null;
  payment_status?: string | null;
  payment_method?: string | null;
  estimated_delivery?: string | null;
  created_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  price: number | string;
  total: number | string;
  products?: { image?: string | null } | null;
}

export async function getOrders(): Promise<OrderRow[]> {
  return fetchAllRows<OrderRow>((from, to) =>
    supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false })
      .range(from, to)
  );
}

/**
 * Change an order's status. Behaviour preserved from the original:
 * for Cash-on-Delivery orders the payment status follows the delivery
 * (delivered -> Paid, anything else -> Unpaid). Returns the fields that were
 * written so the UI can update without a refetch.
 */
export async function updateOrderStatus(
  id: string,
  status: string
): Promise<{ status: string; payment_status?: string }> {
  const { data: order, error: readError } = await supabase
    .from("orders")
    .select("payment_method")
    .eq("id", id)
    .single();

  if (readError) throw readError;

  const patch: { status: string; payment_status?: string } = { status };

  if ((order?.payment_method ?? "").toString().trim().toUpperCase() === "COD") {
    patch.payment_status = status === "delivered" ? "Paid" : "Unpaid";
  }

  const { error } = await supabase.from("orders").update(patch).eq("id", id);
  if (error) throw error;

  return patch;
}

export async function updatePaymentStatus(
  id: string,
  status: PaymentStatusKey
): Promise<string> {
  const value = PAYMENT_STATUS_DB[status];
  const { error } = await supabase
    .from("orders")
    .update({ payment_status: value })
    .eq("id", id);
  if (error) throw error;
  return value;
}

export async function deleteOrder(id: string) {
  const { data, error } = await supabase
    .from("orders")
    .delete()
    .eq("id", id)
    .select();

  if (error) throw error;
  // RLS can silently filter a delete to 0 rows; treat that as a failure so the
  // UI never reports a deletion that did not happen.
  if (!data || data.length === 0) {
    throw new Error("The order was not deleted (no matching row, or not permitted).");
  }
  return data;
}

export async function getOrderItems(orderId: string): Promise<OrderItemRow[]> {
  const { data, error } = await supabase
    .from("order_items")
    .select(
      `
      *,
      products (
        image
      )
    `
    )
    .eq("order_id", orderId);

  if (error) throw error;
  return (data || []) as OrderItemRow[];
}
