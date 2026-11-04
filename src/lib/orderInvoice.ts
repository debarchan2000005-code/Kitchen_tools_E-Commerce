import { supabaseAdmin } from "./supabaseAdmin";
import { getOrderItems, type OrderRow } from "./orders";
import { generateInvoice, type InvoiceSeller } from "./adminInvoice";

/** Load an order's items + the store details and download its invoice PDF. */
export async function downloadOrderInvoice(order: OrderRow, items?: Awaited<ReturnType<typeof getOrderItems>>) {
  const [lines, seller] = await Promise.all([
    items ? Promise.resolve(items) : getOrderItems(order.id),
    (async () => {
  try {
    const { data } = await supabaseAdmin
      .from("settings")
      .select("store_name, address, business_city, business_state, business_pincode, business_country, phone_1, store_email")
      .limit(1)
      .maybeSingle();

    return (data ?? {}) as InvoiceSeller;
  } catch {
    return {} as InvoiceSeller;
  }
})(),
  ]);
  if (!lines.length) {
    throw new Error("This order has no items, so an invoice can't be generated.");
  }
  generateInvoice(order, lines, seller);
}
