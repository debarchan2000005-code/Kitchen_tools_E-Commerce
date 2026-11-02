import { useEffect, useState } from "react";
import { Ban, Download, Package } from "lucide-react";
import { getOrderItems, updateOrderStatus, updatePaymentStatus, type OrderItemRow, type OrderRow } from "../../lib/orders";
import { downloadOrderInvoice } from "../../lib/orderInvoice";
import { errorMessage, formatDate, formatINR } from "../../lib/adminData";
import {
  ORDER_STATUS_OPTIONS,
  normalizeOrderStatus,
  normalizePaymentStatus,
} from "../../lib/orderStatus";
import {
  Button,
  ConfirmDialog,
  ErrorState,
  Modal,
  OrderStatusBadge,
  PaymentBadge,
  Select,
  Spinner,
  useToast,
} from "../ui";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-gray-200 p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-gray-900 text-right break-words min-w-0">{value || "—"}</dd>
    </div>
  );
}

interface Props {
  order: OrderRow | null;
  onClose: () => void;
  /** Called with the fields that changed so the list can update in place. */
  onUpdated: (id: string, patch: Partial<OrderRow>) => void;
}

export function OrderDetails({ order, onClose, onUpdated }: Props) {
  const toast = useToast();
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "status" | "payment" | "invoice">(null);
  const [confirm, setConfirm] = useState<null | "cancel" | "paid" | "unpaid">(null);

  useEffect(() => {
    if (!order) return;
    let live = true;
    setLoading(true);
    setError(null);
    setItems([]);
    getOrderItems(order.id)
      .then((d) => live && setItems(d))
      .catch((e) => live && setError(errorMessage(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [order?.id]);

  if (!order) return null;

  const status = normalizeOrderStatus(order.status);
  const paid = normalizePaymentStatus(order.payment_status) === "paid";

  async function changeStatus(next: string) {
    if (!order) return;
    setBusy("status");
    try {
      const patch = await updateOrderStatus(order.id, next);
      onUpdated(order.id, patch);
      toast.success("Order status updated.");
    } catch (e) {
      toast.error(`Couldn’t update the status. ${errorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function changePayment(next: "paid" | "unpaid") {
    if (!order) return;
    setBusy("payment");
    try {
      const value = await updatePaymentStatus(order.id, next);
      onUpdated(order.id, { payment_status: value });
      toast.success(next === "paid" ? "Marked as paid." : "Marked as unpaid.");
    } catch (e) {
      toast.error(`Couldn’t update the payment. ${errorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function invoice() {
    if (!order) return;
    setBusy("invoice");
    try {
      await downloadOrderInvoice(order, items.length ? items : undefined);
    } catch (e) {
      toast.error(`Couldn’t create the invoice. ${errorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Modal
        open
        size="lg"
        title={`Order ${order.order_number}`}
        subtitle={`Placed ${formatDate(order.created_at, true)}`}
        onClose={onClose}
        footer={
          <>
            {status !== "cancelled" && (
              <Button variant="danger" icon={Ban} onClick={() => setConfirm("cancel")} disabled={!!busy} className="sm:mr-auto">
                Cancel order
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button variant="primary" icon={Download} onClick={invoice} loading={busy === "invoice"} disabled={loading || !!error}>
              Download invoice
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Section title="Status and payment">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500 mb-1.5">Order status</p>
                <div className="flex items-center gap-2">
                  <Select
                    aria-label="Order status"
                    value={status}
                    disabled={busy === "status"}
                    onChange={(e) => (e.target.value === "cancelled" ? setConfirm("cancel") : changeStatus(e.target.value))}
                  >
                    {ORDER_STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-1.5">Payment ({order.payment_method || "method not recorded"})</p>
                <div className="flex items-center gap-3">
                  <PaymentBadge status={order.payment_status} />
                  {paid ? (
                    <Button variant="secondary" size="sm" onClick={() => setConfirm("unpaid")} disabled={!!busy}>
                      Mark unpaid
                    </Button>
                  ) : (
                    <Button variant="success" size="sm" onClick={() => setConfirm("paid")} disabled={!!busy}>
                      Mark as paid
                    </Button>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
              Current: <OrderStatusBadge status={order.status} />
            </div>
          </Section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Section title="Customer">
              <dl>
                <Row label="Name" value={order.customer_name} />
                <Row label="Email" value={order.customer_email} />
                <Row label="Phone" value={order.customer_phone} />
              </dl>
            </Section>
            <Section title="Delivery">
              <dl>
                <Row label="Address" value={order.shipping_address} />
                <Row label="City" value={order.shipping_city} />
                <Row label="State" value={order.shipping_state} />
                <Row label="PIN code" value={order.shipping_pincode} />
                <Row label="Estimated delivery" value={order.estimated_delivery ? formatDate(order.estimated_delivery) : null} />
              </dl>
            </Section>
          </div>

          <Section title="Products">
            {loading ? (
              <Spinner label="Loading items…" />
            ) : error ? (
              <ErrorState message={error} />
            ) : items.length === 0 ? (
              <p className="text-sm text-gray-500">No items are recorded for this order.</p>
            ) : (
              <div className="overflow-x-auto -mx-1">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500 border-b border-gray-200">
                      <th className="py-2 px-1 font-medium">Product</th>
                      <th className="py-2 px-1 font-medium text-center">Qty</th>
                      <th className="py-2 px-1 font-medium text-right">Price</th>
                      <th className="py-2 px-1 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-2 px-1">
                          <div className="flex items-center gap-3 min-w-0">
                            {it.products?.image ? (
                              <img src={it.products.image} alt="" className="h-10 w-10 rounded-lg border border-gray-200 object-cover flex-shrink-0" />
                            ) : (
                              <div className="h-10 w-10 rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-center text-gray-300 flex-shrink-0">
                                <Package size={16} />
                              </div>
                            )}
                            <span className="font-medium text-gray-900 break-words">{it.product_name}</span>
                          </div>
                        </td>
                        <td className="py-2 px-1 text-center tabular-nums">{it.quantity}</td>
                        <td className="py-2 px-1 text-right tabular-nums">{formatINR(it.price)}</td>
                        <td className="py-2 px-1 text-right tabular-nums">{formatINR(it.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          <Section title="Summary">
            <dl>
              <Row label="Subtotal" value={formatINR(order.subtotal)} />
              <Row label="Shipping" value={Number(order.shipping_cost) ? formatINR(order.shipping_cost) : "Free"} />
              <div className="flex justify-between gap-4 pt-2 mt-2 border-t border-gray-200 font-semibold text-gray-900">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatINR(order.total)}</dd>
              </div>
            </dl>
          </Section>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirm === "cancel"}
        title="Cancel this order?"
        message="The order will be marked as cancelled and no longer counts towards revenue. Stock is not changed automatically."
        confirmLabel="Cancel order"
        loading={busy === "status"}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await changeStatus("cancelled");
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm === "paid" || confirm === "unpaid"}
        title={confirm === "paid" ? "Mark as paid?" : "Mark as unpaid?"}
        message={
          confirm === "paid"
            ? "Use this once you have confirmed the money was received. Paid orders count towards revenue."
            : "This order will stop counting towards revenue until it is marked as paid again."
        }
        confirmLabel={confirm === "paid" ? "Mark as paid" : "Mark as unpaid"}
        tone={confirm === "paid" ? "primary" : "warning"}
        loading={busy === "payment"}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await changePayment(confirm === "paid" ? "paid" : "unpaid");
          setConfirm(null);
        }}
      />
    </>
  );
}
