import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, Eye, ShoppingCart, Trash2 } from "lucide-react";
import { deleteOrder, getOrders, updateOrderStatus, type OrderRow } from "../../lib/orders";
import { downloadOrderInvoice } from "../../lib/orderInvoice";
import { errorMessage, formatDate, formatINR } from "../../lib/adminData";
import {
  ORDER_STATUS_OPTIONS,
  normalizeOrderStatus,
  normalizePaymentStatus,
  type OrderStatusKey,
} from "../../lib/orderStatus";
import { OrderDetails } from "../components/OrderDetails";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  OrderStatusBadge,
  PageHeader,
  Pagination,
  PaymentBadge,
  SearchInput,
  Select,
  SkeletonRows,
  SortableTh,
  Td,
  Th,
  cx,
  useToast,
} from "../ui";

type SortKey = "date" | "total" | "status";
const STATUS_ORDER: Record<OrderStatusKey, number> = { pending: 0, "out for delivery": 1, delivered: 2, cancelled: 3 };

export function OrdersPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const statusFilter = (params.get("status") as OrderStatusKey | null) ?? "all";
  const [search, setSearch] = useState("");
  const [payFilter, setPayFilter] = useState<"all" | "paid" | "unpaid">("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [selected, setSelected] = useState<OrderRow | null>(null);
  const [deleting, setDeleting] = useState<OrderRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [cancelling, setCancelling] = useState<OrderRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOrders(await getOrders());
    } catch (e) {
      setError(errorMessage(e, "Failed to load orders."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => setPage(1), [search, statusFilter, payFilter, methodFilter, sort, pageSize]);

  function setStatusFilter(v: string) {
    const next = new URLSearchParams(params);
    if (v === "all") next.delete("status");
    else next.set("status", v);
    setParams(next, { replace: true });
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length, pending: 0, "out for delivery": 0, delivered: 0, cancelled: 0 };
    orders.forEach((o) => c[normalizeOrderStatus(o.status)]++);
    return c;
  }, [orders]);

  const methods = useMemo(
    () => Array.from(new Set(orders.map((o) => (o.payment_method ?? "").trim()).filter(Boolean))).sort(),
    [orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (statusFilter !== "all" && normalizeOrderStatus(o.status) !== statusFilter) return false;
      if (payFilter !== "all" && (normalizePaymentStatus(o.payment_status) === "paid" ? "paid" : "unpaid") !== payFilter) return false;
      if (methodFilter !== "all" && (o.payment_method ?? "").trim() !== methodFilter) return false;
      if (!q) return true;
      return [o.order_number, o.customer_name, o.customer_email, o.customer_phone].some((v) =>
        (v ?? "").toString().toLowerCase().includes(q)
      );
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sort.key === "total") return (Number(a.total) - Number(b.total)) * dir;
      if (sort.key === "status")
        return (STATUS_ORDER[normalizeOrderStatus(a.status)] - STATUS_ORDER[normalizeOrderStatus(b.status)]) * dir;
      return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * dir;
    });
  }, [orders, search, statusFilter, payFilter, methodFilter, sort]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const hasFilters = !!search || statusFilter !== "all" || payFilter !== "all" || methodFilter !== "all";

  function clearFilters() {
    setSearch("");
    setPayFilter("all");
    setMethodFilter("all");
    setStatusFilter("all");
  }
  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "status" ? "asc" : "desc" }));
  }
  function patchOrder(id: string, patch: Partial<OrderRow>) {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
    setSelected((s) => (s && s.id === id ? { ...s, ...patch } : s));
  }

  async function changeStatus(order: OrderRow, next: string) {
    setBusyId(order.id);
    try {
      patchOrder(order.id, await updateOrderStatus(order.id, next));
      toast.success(`Order ${order.order_number} updated.`);
    } catch (e) {
      toast.error(`Couldn’t update order ${order.order_number}. ${errorMessage(e)}`);
    } finally {
      setBusyId(null);
    }
  }

  async function invoice(order: OrderRow) {
    setBusyId(order.id);
    try {
      await downloadOrderInvoice(order);
    } catch (e) {
      toast.error(`Couldn’t create the invoice. ${errorMessage(e)}`);
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteOrder(deleting.id);
      setOrders((prev) => prev.filter((o) => o.id !== deleting.id));
      toast.success(`Order ${deleting.order_number} deleted.`);
      setDeleting(null);
    } catch (e) {
      toast.error(`Couldn’t delete the order. ${errorMessage(e)}`);
    } finally {
      setDeleteBusy(false);
    }
  }

  const statusSelect = (o: OrderRow) => (
    <Select
      aria-label={`Status of order ${o.order_number}`}
      value={normalizeOrderStatus(o.status)}
      disabled={busyId === o.id}
      className="!py-1.5 min-w-[9.5rem]"
      onChange={(e) => (e.target.value === "cancelled" ? setCancelling(o) : changeStatus(o, e.target.value))}
    >
      {ORDER_STATUS_OPTIONS.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </Select>
  );

  const actions = (o: OrderRow) => (
    <div className="flex items-center justify-end gap-0.5">
      <IconButton icon={Eye} label="View order" tone="edit" onClick={() => setSelected(o)} />
      <IconButton icon={Download} label="Download invoice" tone="neutral" onClick={() => invoice(o)} disabled={busyId === o.id} />
      <IconButton icon={Trash2} label="Delete order" tone="delete" onClick={() => setDeleting(o)} />
    </div>
  );

  return (
    <div>
      <PageHeader title="Orders" description="Track, update and invoice every customer order." />

      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Filter by status">
        {[{ value: "all", label: "All" }, ...ORDER_STATUS_OPTIONS].map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={statusFilter === s.value}
            onClick={() => setStatusFilter(s.value)}
            className={cx(
              "px-3 py-1.5 rounded-full text-sm border transition-colors",
              statusFilter === s.value
                ? "bg-blue-600 border-blue-600 text-white"
                : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
            )}
          >
            {s.label} <span className="tabular-nums opacity-80">({counts[s.value] ?? 0})</span>
          </button>
        ))}
      </div>

      <Card padded={false}>
        <div className="p-4 grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-gray-200">
          <SearchInput value={search} onChange={setSearch} placeholder="Search order no., name, email or phone" />
          <Select aria-label="Payment status" value={payFilter} onChange={(e) => setPayFilter(e.target.value as typeof payFilter)}>
            <option value="all">All payments</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid / pending</option>
          </Select>
          <Select aria-label="Payment method" value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} disabled={methods.length === 0}>
            <option value="all">All methods</option>
            {methods.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
          <Button variant="secondary" onClick={clearFilters} disabled={!hasFilters}>
            Clear filters
          </Button>
        </div>

        {loading ? (
          <SkeletonRows />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title={orders.length === 0 ? "No orders yet" : "No orders match these filters"}
            message={orders.length === 0 ? "New orders from your store will appear here." : "Try a different search or clear the filters."}
            action={hasFilters ? <Button variant="secondary" onClick={clearFilters}>Clear filters</Button> : undefined}
          />
        ) : (
          <>
            {/* Desktop / tablet table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <Th>Order</Th>
                    <Th>Customer</Th>
                    <SortableTh label="Date" active={sort.key === "date"} direction={sort.dir} onClick={() => toggleSort("date")} />
                    <SortableTh label="Total" align="right" active={sort.key === "total"} direction={sort.dir} onClick={() => toggleSort("total")} />
                    <Th>Payment</Th>
                    <SortableTh label="Status" active={sort.key === "status"} direction={sort.dir} onClick={() => toggleSort("status")} />
                    <Th align="right">Actions</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pageRows.map((o) => (
                    <tr key={o.id} className="hover:bg-gray-50">
                      <Td className="font-medium text-gray-900 whitespace-nowrap">{o.order_number}</Td>
                      <Td className="max-w-[200px]">
                        <p className="truncate text-gray-900">{o.customer_name || "—"}</p>
                        <p className="truncate text-xs text-gray-500">{o.customer_email}</p>
                      </Td>
                      <Td className="whitespace-nowrap">{formatDate(o.created_at)}</Td>
                      <Td align="right" className="tabular-nums whitespace-nowrap">{formatINR(o.total)}</Td>
                      <Td>
                        <div className="flex flex-col items-start gap-1">
                          <PaymentBadge status={o.payment_status} />
                          <span className="text-xs text-gray-500">{o.payment_method || "—"}</span>
                        </div>
                      </Td>
                      <Td>{statusSelect(o)}</Td>
                      <Td align="right">{actions(o)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="md:hidden divide-y divide-gray-100">
              {pageRows.map((o) => (
                <li key={o.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900">{o.order_number}</p>
                      <p className="text-sm text-gray-600 truncate">{o.customer_name}</p>
                      <p className="text-xs text-gray-500">{formatDate(o.created_at)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">{formatINR(o.total)}</p>
                      <div className="mt-1 flex flex-col items-end gap-1">
                        <OrderStatusBadge status={o.status} />
                        <PaymentBadge status={o.payment_status} />
                      </div>
                    </div>
                  </div>
                  {statusSelect(o)}
                  {actions(o)}
                </li>
              ))}
            </ul>

            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPage={setPage} onPageSize={setPageSize} />
          </>
        )}
      </Card>

      <OrderDetails order={selected} onClose={() => setSelected(null)} onUpdated={patchOrder} />

      <ConfirmDialog
        open={!!cancelling}
        title="Cancel this order?"
        message={`Order ${cancelling?.order_number ?? ""} will be marked as cancelled and stop counting towards revenue. Stock is not changed automatically.`}
        confirmLabel="Cancel order"
        loading={!!cancelling && busyId === cancelling.id}
        onCancel={() => setCancelling(null)}
        onConfirm={async () => {
          if (cancelling) await changeStatus(cancelling, "cancelled");
          setCancelling(null);
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete this order permanently?"
        message={`Order ${deleting?.order_number ?? ""} and its record will be removed. This cannot be undone. To keep the record, cancel the order instead.`}
        confirmLabel="Delete order"
        loading={deleteBusy}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
