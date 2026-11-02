import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Clock,
  FolderPlus,
  IndianRupee,
  Package,
  PlusCircle,
  ShoppingCart,
  Users,
  XCircle,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import {
  awaitingPayment,
  computeKpis,
  loadDashboardData,
  revenueSeries,
  salesOverview,
  statusCounts,
  type DashboardData,
  type RevenueRange,
} from "../../lib/dashboard";
import {
  getDashboardWidgets,
  reorderDashboardWidgets,
  setDashboardWidgetEnabled,
  type DashboardWidget,
} from "../../lib/dashboardWidgets";
import { getSettings, readLowStockThreshold, DEFAULT_LOW_STOCK_THRESHOLD } from "../../lib/settings";
import { requestNotificationPermission, showOrderNotification } from "../../lib/browserNotifications";
import { errorMessage, formatINR } from "../../lib/adminData";
import { ORDER_STATUS_OPTIONS } from "../../lib/orderStatus";
import { DashboardWidgetControls } from "../components/DashboardWidgetControls";
import {
  Button,
  ButtonLink,
  Card,
  CardTitle,
  ErrorState,
  OrderStatusBadge,
  PageHeader,
  PaymentBadge,
  Spinner,
  StatCard,
  cx,
  useToast,
} from "../ui";

const RANGES: { value: RevenueRange; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "3m", label: "3 months" },
  { value: "6m", label: "6 months" },
  { value: "1y", label: "12 months" },
];

const SECTION_SPAN: Record<string, string> = {
  revenue_chart: "xl:col-span-2",
  quick_actions: "xl:col-span-2",
  order_status_overview: "xl:col-span-2",
};

function EmptyLine({ children }: { children: string }) {
  return <p className="text-sm text-gray-500 py-4">{children}</p>;
}

export function DashboardPage() {
  const toast = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(DEFAULT_LOW_STOCK_THRESHOLD);
  const [widgets, setWidgets] = useState<DashboardWidget[]>([]);
  const [range, setRange] = useState<RevenueRange>("30d");
  const [canNotify, setCanNotify] = useState(
    typeof Notification !== "undefined" && Notification.permission === "default"
  );
  const thresholdRef = useRef(threshold);
  thresholdRef.current = threshold;

  const load = useCallback(async () => {
    try {
      const d = await loadDashboardData(thresholdRef.current);
      setData(d);
      setError(null);
    } catch (e) {
      setError(errorMessage(e, "Failed to load the dashboard."));
    }
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const s = await getSettings(supabaseAdmin);
        if (live) {
          const t = readLowStockThreshold(s);
          thresholdRef.current = t;
          setThreshold(t);
        }
      } catch {
        /* settings unreadable: keep the default threshold */
      }
      if (live) load();
    })();
    getDashboardWidgets()
      .then((w) => live && setWidgets(w))
      .catch(() => {
        /* dashboard_widgets table not available: every widget simply shows */
      });
    return () => {
      live = false;
    };
  }, [load]);

  // One realtime subscription for the whole page; refreshes are debounced.
  useEffect(() => {
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(load, 600);
    };
    const channel = supabaseAdmin
      .channel("admin-dashboard")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (payload) => {
        refresh();
        if (payload.eventType === "INSERT") {
          const o = payload.new as { customer_name?: string; order_number?: string };
          showOrderNotification("New order received", `${o.customer_name ?? "A customer"} placed order ${o.order_number ?? ""}`);
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "products" }, refresh)
      .subscribe();
    return () => {
      window.clearTimeout(timer);
      supabaseAdmin.removeChannel(channel);
    };
  }, [load]);

  async function toggleWidget(key: string, enabled: boolean) {
    const prev = widgets;
    setWidgets((p) => p.map((w) => (w.widget_key === key ? { ...w, is_enabled: enabled } : w)));
    try {
      await setDashboardWidgetEnabled(key, enabled);
    } catch (e) {
      setWidgets(prev);
      toast.error(`Couldn’t save that change. ${errorMessage(e)}`);
    }
  }

  async function moveWidget(key: string, dir: "up" | "down") {
    const ordered = [...widgets].sort((a, b) => a.display_order - b.display_order);
    const idx = ordered.findIndex((w) => w.widget_key === key);
    const swap = dir === "up" ? idx - 1 : idx + 1;
    if (idx < 0 || swap < 0 || swap >= ordered.length) return;
    const prev = widgets;
    [ordered[idx], ordered[swap]] = [ordered[swap], ordered[idx]];
    const reindexed = ordered.map((w, i) => ({ ...w, display_order: i }));
    setWidgets(reindexed);
    try {
      await reorderDashboardWidgets(reindexed.map((w) => w.widget_key));
    } catch (e) {
      setWidgets(prev);
      toast.error(`Couldn’t save the new order. ${errorMessage(e)}`);
    }
  }

  const isOn = (key: string) => widgets.find((w) => w.widget_key === key)?.is_enabled ?? true;
  const orderOf = (key: string) => widgets.find((w) => w.widget_key === key)?.display_order ?? 999;

  const orders = data?.orders ?? [];
  const kpis = useMemo(() => computeKpis(orders), [orders]);
  const counts = useMemo(() => statusCounts(orders), [orders]);
  const sales = useMemo(() => salesOverview(orders), [orders]);
  const series = useMemo(() => revenueSeries(orders, range), [orders, range]);
  const unpaid = useMemo(() => awaitingPayment(orders), [orders]);
  const hasRevenue = series.some((p) => p.revenue > 0);

  if (error && !data) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Card><ErrorState message={error} onRetry={load} /></Card>
      </>
    );
  }
  if (!data) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Spinner />
      </>
    );
  }

  const KPIS = [
    { key: "kpi_revenue", label: "Paid revenue", value: formatINR(kpis.revenue), icon: IndianRupee, tone: "green" as const, hint: "Paid, not cancelled", to: "/admin/orders" },
    { key: "kpi_orders", label: "Total orders", value: kpis.totalOrders, icon: ShoppingCart, tone: "blue" as const, to: "/admin/orders" },
    { key: "kpi_pending_payments", label: "Awaiting payment", value: kpis.awaitingPayment, icon: Clock, tone: "amber" as const, hint: "Unpaid, not cancelled", to: "/admin/orders" },
    { key: "kpi_cancelled_orders", label: "Cancelled orders", value: kpis.cancelled, icon: XCircle, tone: "red" as const, to: "/admin/orders?status=cancelled" },
    { key: "kpi_products", label: "Products", value: data.productCount, icon: Package, tone: "blue" as const, to: "/admin/products" },
    { key: "kpi_customers", label: "Customers", value: data.customerCount, icon: Users, tone: "blue" as const, to: "/admin/customers" },
  ].filter((k) => isOn(k.key));

  const sections: { key: string; node: React.ReactNode }[] = [
    {
      key: "order_status_overview",
      node: (
        <Card>
          <CardTitle title="Orders by status" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ORDER_STATUS_OPTIONS.map((s) => (
              <Link
                key={s.value}
                to={`/admin/orders?status=${encodeURIComponent(s.value)}`}
                className="rounded-lg border border-gray-200 p-3 hover:border-blue-300 transition-colors"
              >
                <p className="text-2xl font-semibold tabular-nums text-gray-900">{counts[s.value]}</p>
                <div className="mt-1.5"><OrderStatusBadge status={s.value} /></div>
              </Link>
            ))}
          </div>
        </Card>
      ),
    },
    {
      key: "revenue_chart",
      node: (
        <Card>
          <CardTitle
            title="Paid revenue"
            description="Orders that are paid and not cancelled."
            action={
              <div className="flex bg-gray-100 rounded-lg p-1 flex-wrap" role="group" aria-label="Chart range">
                {RANGES.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    aria-pressed={range === r.value}
                    onClick={() => setRange(r.value)}
                    className={cx(
                      "px-2.5 py-1 text-xs font-medium rounded-md transition-colors",
                      range === r.value ? "bg-white text-blue-700 shadow-sm" : "text-gray-500 hover:text-gray-800"
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            }
          />
          <div className="h-72 min-w-0">
            {!hasRevenue ? (
              <div className="h-full flex items-center justify-center text-sm text-gray-500">No paid orders in this period.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ left: 0, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#6b7280" }} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis tick={{ fontSize: 12, fill: "#6b7280" }} width={56} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v))} />
                  <Tooltip formatter={(v) => [formatINR(Number(v)), "Revenue"]} />
                  <Area type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2} fill="#2563eb" fillOpacity={0.1} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      ),
    },
    {
      key: "recent_orders",
      node: (
        <Card>
          <CardTitle title="Recent orders" action={<Link to="/admin/orders" className="text-sm text-blue-600 hover:underline">View all</Link>} />
          {orders.length === 0 ? (
            <EmptyLine>No orders yet.</EmptyLine>
          ) : (
            <ul className="divide-y divide-gray-100">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 truncate">{o.customer_name || "Customer"}</p>
                    <p className="text-xs text-gray-500">{o.order_number}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-semibold tabular-nums">{formatINR(o.total)}</p>
                    <div className="mt-1 flex gap-1.5 justify-end flex-wrap">
                      <OrderStatusBadge status={o.status} />
                      <PaymentBadge status={o.payment_status} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      key: "pending_payments",
      node: (
        <Card>
          <CardTitle title="Awaiting payment" description="Unpaid orders that are still active." />
          {unpaid.length === 0 ? (
            <EmptyLine>No orders are waiting for payment.</EmptyLine>
          ) : (
            <ul className="divide-y divide-gray-100">
              {unpaid.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 truncate">{o.customer_name || "Customer"}</p>
                    <p className="text-xs text-gray-500 truncate">{o.order_number} · {o.payment_method || "—"}</p>
                  </div>
                  <p className="font-semibold tabular-nums flex-shrink-0">{formatINR(o.total)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      key: "sales_overview",
      node: (
        <Card>
          <CardTitle title="Sales summary" description="Paid revenue." />
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-gray-600">Today</dt><dd className="font-semibold tabular-nums">{formatINR(sales.today)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-600">Last 7 days</dt><dd className="font-semibold tabular-nums">{formatINR(sales.week)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-600">This month</dt><dd className="font-semibold tabular-nums">{formatINR(sales.month)}</dd></div>
            <div className="flex justify-between pt-3 border-t border-gray-100"><dt className="text-gray-600">Orders today</dt><dd className="font-semibold tabular-nums">{sales.ordersToday}</dd></div>
          </dl>
        </Card>
      ),
    },
    {
      key: "low_stock",
      node: (
        <Card>
          <CardTitle title="Low stock" description={`At or below ${threshold} units. Change this in Settings.`} />
          {data.lowStock.length === 0 ? (
            <EmptyLine>All products are sufficiently stocked.</EmptyLine>
          ) : (
            <ul className="divide-y divide-gray-100">
              {data.lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {p.image ? (
                      <img src={p.image} alt="" className="h-10 w-10 rounded-lg border border-gray-200 object-cover flex-shrink-0" />
                    ) : (
                      <div className="h-10 w-10 rounded-lg border border-gray-200 bg-gray-50 flex-shrink-0" />
                    )}
                    <span className="truncate text-sm font-medium text-gray-900">{p.name}</span>
                  </div>
                  <span className={cx("text-xs font-medium px-2.5 py-0.5 rounded-full flex-shrink-0", p.stock_quantity <= 0 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700")}>
                    {p.stock_quantity <= 0 ? "Out of stock" : `${p.stock_quantity} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      key: "best_sellers",
      node: (
        <Card>
          <CardTitle title="Best sellers" description="By units sold, excluding cancelled orders." />
          {data.bestSellers.length === 0 ? (
            <EmptyLine>Sales data will appear once orders include products.</EmptyLine>
          ) : (
            <ul className="divide-y divide-gray-100">
              {data.bestSellers.map((p) => (
                <li key={p.key} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {p.image ? (
                      <img src={p.image} alt="" className="h-10 w-10 rounded-lg border border-gray-200 object-cover flex-shrink-0" />
                    ) : (
                      <div className="h-10 w-10 rounded-lg border border-gray-200 bg-gray-50 flex-shrink-0" />
                    )}
                    <span className="truncate text-sm font-medium text-gray-900">{p.name}</span>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold tabular-nums">{p.quantity} sold</p>
                    <p className="text-xs text-gray-500 tabular-nums">{formatINR(p.revenue)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      key: "quick_actions",
      node: (
        <Card>
          <CardTitle title="Quick actions" />
          <div className="flex flex-wrap gap-2">
            <ButtonLink to="/admin/products?new=1" icon={PlusCircle}>Add product</ButtonLink>
            <ButtonLink to="/admin/categories?new=1" icon={FolderPlus} variant="secondary">Add category</ButtonLink>
            <ButtonLink to="/admin/orders" icon={ShoppingCart} variant="secondary">View orders</ButtonLink>
          </div>
        </Card>
      ),
    },
  ]
    .filter((s) => isOn(s.key))
    .sort((a, b) => orderOf(a.key) - orderOf(b.key));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="A live overview of your store."
        actions={
          canNotify ? (
            <Button
              variant="secondary"
              icon={Bell}
              onClick={async () => {
                const ok = await requestNotificationPermission();
                setCanNotify(false);
                ok ? toast.success("Order alerts are on.") : toast.info("Browser notifications were not allowed.");
              }}
            >
              Enable order alerts
            </Button>
          ) : undefined
        }
      />

      <DashboardWidgetControls widgets={widgets} onToggle={toggleWidget} onMove={moveWidget} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {KPIS.map((k) => (
          <StatCard key={k.key} label={k.label} value={k.value} icon={k.icon} tone={k.tone} hint={k.hint} to={k.to} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {sections.map((s) => (
          <div key={s.key} className={cx("min-w-0", SECTION_SPAN[s.key])}>{s.node}</div>
        ))}
      </div>
    </div>
  );
}
