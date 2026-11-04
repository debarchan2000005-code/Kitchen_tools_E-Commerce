import { ShoppingCart } from "lucide-react";
import type { CustomerRecord } from "../../lib/customers";
import { formatDate, formatINR } from "../../lib/adminData";
import { Badge, ButtonLink, Button, Modal, OrderStatusBadge, PaymentBadge } from "../ui";

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="text-sm text-gray-900 break-words">{value || "—"}</dd>
    </div>
  );
}

export function CustomerDetails({ customer, onClose }: { customer: CustomerRecord | null; onClose: () => void }) {
  if (!customer) return null;
  const address = [customer.address, customer.city, customer.state, customer.pincode].filter(Boolean).join(", ");
  return (
    <Modal
      open
      size="lg"
      title={customer.name || customer.email || "Customer"}
      subtitle={customer.kind === "account" ? "Registered customer" : "Guest checkout"}
      onClose={onClose}
      footer={<Button variant="secondary" onClick={onClose}>Close</Button>}
    >
      <div className="space-y-6">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Info label="Email" value={customer.email} />
          <Info label="Phone" value={customer.phone} />
          <Info label="Latest delivery address" value={address} />
          <Info label="Customer since" value={customer.joined ? formatDate(customer.joined) : customer.orders.length ? formatDate(customer.orders[customer.orders.length - 1].created_at) : null} />
          <Info label="Orders" value={String(customer.orderCount)} />
          <Info label="Total spent (excl. cancelled)" value={formatINR(customer.totalSpent)} />
        </dl>

        <div>
          <h3 className="text-sm font-semibold text-gray-900 mb-2">Order history</h3>
          {customer.orders.length === 0 ? (
            <p className="text-sm text-gray-500 flex items-center gap-2"><ShoppingCart size={16} /> No orders yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr><th className="text-left font-medium px-3 py-2">Order</th><th className="text-left font-medium px-3 py-2">Date</th><th className="text-left font-medium px-3 py-2">Status</th><th className="text-left font-medium px-3 py-2">Payment</th><th className="text-right font-medium px-3 py-2">Total</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {customer.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-3 py-2 font-medium">{o.order_number}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{formatDate(o.created_at)}</td>
                      <td className="px-3 py-2"><OrderStatusBadge status={o.status} /></td>
                      <td className="px-3 py-2"><PaymentBadge status={o.payment_status} /></td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatINR(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {customer.orders.length > 0 && (
            <p className="text-xs text-gray-500 mt-2 flex items-center gap-2 flex-wrap">
              Order details, payment and invoices are managed in Orders.
              <ButtonLink to="/admin/orders" size="sm" variant="secondary">Open Orders</ButtonLink>
            </p>
          )}
        </div>
        {customer.kind === "guest" && <Badge tone="gray">Guest: no account</Badge>}
      </div>
    </Modal>
  );
}
