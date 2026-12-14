import { useMemo, useState } from "react";
import { IndianRupee, Repeat, ShoppingBag, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  SEGMENT_META,
  compactINR,
  type CustomerRank,
  type CustomersData,
  type OverviewData,
  type SegmentKey,
} from "../../../lib/analytics";
import type { ResolvedRange } from "../../../lib/analyticsRange";
import { formatDate, formatINR } from "../../../lib/adminData";
import { Td, Th, cx } from "../../ui";
import {
  AXIS_TICK,
  COLORS,
  ChartBox,
  MetricCard,
  Panel,
  RankingBar,
  SegmentedControl,
  TOOLTIP_STYLE,
  TableWrap,
  useSortable,
  type RankDatum,
} from "./shared";
import type { Query } from "./useAnalyticsData";

const SEGMENT_COLORS: Record<SegmentKey, string> = {
  one_time: COLORS.primarySoft,
  repeat: COLORS.primary,
  vip: COLORS.primaryDark,
  inactive: "#94a3b8",
};
const SEGMENT_ORDER: SegmentKey[] = ["one_time", "repeat", "vip", "inactive"];

type RankTab = "value" | "least" | "frequent";
const RANK_TABS: { value: RankTab; label: string }[] = [
  { value: "value", label: "Most valuable" },
  { value: "least", label: "Least valuable" },
  { value: "frequent", label: "Most frequent" },
];

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

function RankingTable({ rows }: { rows: CustomerRank[] }) {
  const { sorted, header } = useSortable(rows, "rank", "asc");
  return (
    <TableWrap>
      <thead>
        <tr>
          {header("#", "rank", "left", "asc")}
          {header("Customer", "name", "left", "asc")}
          {header("Lifetime spend", "lifetime_spend", "right")}
          {header("Lifetime orders", "lifetime_orders", "right")}
          {header("Spend in period", "period_spend", "right")}
          {header("Orders in period", "period_orders", "right")}
          {header("Last order", "last_order_at", "right")}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {sorted.map((c) => (
          <tr key={`${c.rank}-${c.name}`}>
            <Td className="text-gray-400 tabular-nums">{c.rank}</Td>
            <Td>
              <p className="font-medium text-gray-900 truncate max-w-[200px]">{c.name}</p>
              {c.email && <p className="text-xs text-gray-400">{c.email}</p>}
            </Td>
            <Td align="right" className="tabular-nums font-medium">{formatINR(c.lifetime_spend)}</Td>
            <Td align="right" className="tabular-nums">{c.lifetime_orders}</Td>
            <Td align="right" className="tabular-nums">{formatINR(c.period_spend)}</Td>
            <Td align="right" className="tabular-nums">{c.period_orders}</Td>
            <Td align="right" className="whitespace-nowrap">{formatDate(c.last_order_at)}</Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function Rankings({ customers }: { customers: Query<CustomersData> }) {
  const [tab, setTab] = useState<RankTab>("value");
  const d = customers.data;
  const rows: CustomerRank[] = !d ? [] : tab === "value" ? d.top_value : tab === "least" ? d.least_value : d.most_frequent;

  const chart: RankDatum[] = rows.map((r) => ({
    label: r.name,
    value: tab === "frequent" ? r.lifetime_orders : r.lifetime_spend,
    email: r.email,
  }));

  const copy: Record<RankTab, { desc: string; value: string }> = {
    value: { desc: "Customers who bought in this period, ranked by lifetime paid spending.", value: "Lifetime spend" },
    least: { desc: "Lowest lifetime paid spending among customers who bought in this period.", value: "Lifetime spend" },
    frequent: { desc: "Customers who bought in this period, ranked by lifetime paid orders.", value: "Lifetime orders" },
  };

  return (
    <Panel
      title="Customer rankings"
      description={copy[tab].desc}
      action={<SegmentedControl label="Ranking" options={RANK_TABS} value={tab} onChange={setTab} />}
      query={customers}
      empty={rows.length === 0}
      emptyTitle="No purchasing customers"
      emptyMessage="No customer placed a paid order in the selected date range."
    >
      <RankingBar
        data={chart}
        format={tab === "frequent" ? (v) => String(Math.round(v)) : compactINR}
        valueName={copy[tab].value}
        color={tab === "least" ? COLORS.neutral : COLORS.primary}
        ariaLabel={`${RANK_TABS.find((t) => t.value === tab)?.label} customers`}
        tooltipExtra={(r) => (typeof r.email === "string" ? r.email : null)}
      />
      <div className="mt-4 border-t border-gray-100 pt-2">
        {/* key resets the table's own sort when the ranking changes */}
        <RankingTable key={tab} rows={rows} />
      </div>
    </Panel>
  );
}

interface SegChartRow {
  metric: string;
  [key: string]: string | number;
}

function Segmentation({ customers }: { customers: Query<CustomersData> }) {
  const d = customers.data;

  const model = useMemo(() => {
    if (!d) return null;
    const by = new Map(d.segments.map((s) => [s.segment, s]));
    const totalC = d.segments.reduce((n, s) => n + s.customers, 0);
    const totalR = d.segments.reduce((n, s) => n + s.revenue, 0);
    const customersRow: SegChartRow = { metric: "Customers" };
    const revenueRow: SegChartRow = { metric: "Lifetime revenue" };
    SEGMENT_ORDER.forEach((k) => {
      const s = by.get(k);
      customersRow[k] = pct(s?.customers ?? 0, totalC);
      customersRow[`${k}_raw`] = `${s?.customers ?? 0} customers`;
      revenueRow[k] = pct(s?.revenue ?? 0, totalR);
      revenueRow[`${k}_raw`] = formatINR(s?.revenue ?? 0);
    });
    return { rows: [customersRow, revenueRow], totalC, totalR, by };
  }, [d]);

  return (
    <Panel
      title="Customer segmentation"
      description="Share of customers versus share of lifetime revenue in each segment."
      query={customers}
      empty={!!model && model.totalC === 0}
      emptyTitle="No customers yet"
      emptyMessage="Segments appear once customers have paid orders."
    >
      {d && model && (
        <>
          <ChartBox height={190}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={model.rows} layout="vertical" margin={{ left: 0, right: 16, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={COLORS.grid} />
                <XAxis type="number" domain={[0, 100]} tick={AXIS_TICK} tickFormatter={(v) => `${v}%`} />
                <YAxis type="category" dataKey="metric" width={104} tick={AXIS_TICK} />
                <Tooltip
                  cursor={{ fill: "#f3f4f6" }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name, item) => {
                    const key = SEGMENT_ORDER.find((k) => SEGMENT_META[k].label === name);
                    const raw = key ? (item.payload as SegChartRow)[`${key}_raw`] : "";
                    return [`${value}% · ${raw}`, name];
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                {SEGMENT_ORDER.map((k) => (
                  <Bar
                    key={k}
                    dataKey={k}
                    name={SEGMENT_META[k].label}
                    stackId="seg"
                    fill={SEGMENT_COLORS[k]}
                    maxBarSize={44}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </ChartBox>

          <div className="mt-3 overflow-x-auto -mx-4 sm:-mx-5">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr>
                  <Th>Segment</Th>
                  <Th align="right">Customers</Th>
                  <Th align="right">Lifetime revenue</Th>
                  <Th align="right">Revenue share</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {SEGMENT_ORDER.map((k) => {
                  const s = model.by.get(k);
                  return (
                    <tr key={k}>
                      <Td>
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: SEGMENT_COLORS[k] }} />
                          <div className="min-w-0">
                            <p className="font-medium text-gray-900">{SEGMENT_META[k].label}</p>
                            <p className="text-xs text-gray-400">{SEGMENT_META[k].description}</p>
                          </div>
                        </div>
                      </Td>
                      <Td align="right" className="tabular-nums">{s?.customers ?? 0}</Td>
                      <Td align="right" className="tabular-nums">{formatINR(s?.revenue ?? 0)}</Td>
                      <Td align="right" className="tabular-nums">{pct(s?.revenue ?? 0, model.totalR)}%</Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-gray-400">
            Counted as of {formatDate(d.as_of)}. Segments are exclusive; inactive takes priority. VIP means a lifetime
            spend of at least {formatINR(d.vip_threshold)} (the 90th percentile of paying customers).
          </p>
        </>
      )}
    </Panel>
  );
}

function Retention({ customers, range }: { customers: Query<CustomersData>; range: ResolvedRange }) {
  const d = customers.data;

  const view = useMemo(() => {
    if (!d) return null;
    const r = d.retention;
    const totalC = d.segments.reduce((n, s) => n + s.customers, 0);
    const seg = (k: SegmentKey) => d.segments.find((s) => s.segment === k);
    const totalR = d.segments.reduce((n, s) => n + s.revenue, 0);
    const periodRevenue = r.new_customer_revenue + r.returning_customer_revenue;
    const retentionRate =
      r.retention_available && r.previous_customers > 0 ? pct(r.retained_customers, r.previous_customers) : null;

    const insights: string[] = [];
    if (retentionRate !== null) {
      insights.push(
        `${retentionRate}% of the previous period's customers (${r.retained_customers} of ${r.previous_customers}) bought again in this period.`
      );
    }
    if (!range.isAllTime && periodRevenue > 0) {
      insights.push(
        `Returning customers generated ${formatINR(r.returning_customer_revenue)} (${pct(r.returning_customer_revenue, periodRevenue)}%) of this period's paid revenue.`
      );
    }
    if (totalC > 0) {
      insights.push(
        `${pct(seg("one_time")?.customers ?? 0, totalC)}% of customers have ordered only once, and ${pct(seg("inactive")?.customers ?? 0, totalC)}% have not placed a paid order in 90+ days.`
      );
    }
    const vip = seg("vip");
    if (vip && vip.customers > 0 && totalC > 0 && totalR > 0) {
      insights.push(
        `VIP customers are ${pct(vip.customers, totalC)}% of customers but ${pct(vip.revenue, totalR)}% of lifetime revenue.`
      );
    }
    return { r, totalC, retentionRate, insights, periodRevenue };
  }, [d, range.isAllTime]);

  return (
    <Panel
      title="Customer retention"
      description="How many customers come back, and how quickly."
      query={customers}
      empty={!!view && view.totalC === 0}
      emptyTitle="No retention data yet"
      emptyMessage="Retention appears once customers have paid orders."
    >
      {d && view && (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <Tile
              label="Retention rate"
              value={view.retentionRate === null ? "—" : `${view.retentionRate}%`}
              hint={
                view.retentionRate === null
                  ? range.isAllTime || !range.prevFrom
                    ? "Turn on comparison with a bounded range"
                    : "No customers in the previous period"
                  : `${view.r.retained_customers} of ${view.r.previous_customers} came back`
              }
            />
            <Tile
              label="New vs returning"
              value={`${view.r.new_customers} / ${view.r.returning_customers}`}
              hint="Customers in this period"
            />
            <Tile
              label="Days between repeat orders"
              value={view.r.avg_repeat_gap_days === null ? "—" : `${view.r.avg_repeat_gap_days}`}
              hint={view.r.avg_repeat_gap_days === null ? "No repeat buyers yet" : "Average, repeat buyers"}
            />
            <Tile
              label="Returning-customer revenue"
              value={view.periodRevenue > 0 && !range.isAllTime ? formatINR(view.r.returning_customer_revenue) : "—"}
              hint={range.isAllTime ? "Not applicable for all time" : "Paid revenue in this period"}
            />
          </dl>
          {view.insights.length > 0 && (
            <ul className="mt-4 space-y-2 border-t border-gray-100 pt-4">
              {view.insights.map((t) => (
                <li key={t} className="flex gap-2 text-sm text-gray-600">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-blue-500 flex-shrink-0" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Panel>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg border border-gray-200 p-3 min-w-0">
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="text-xl font-semibold text-gray-900 mt-1 tabular-nums truncate">{value}</dd>
      <p className="text-xs text-gray-400 mt-1">{hint}</p>
    </div>
  );
}

export function CustomerSection({
  overview,
  customers,
  range,
}: {
  overview: Query<OverviewData>;
  customers: Query<CustomersData>;
  range: ResolvedRange;
}) {
  const cur = overview.data?.current;
  const prev = overview.data?.previous ?? null;
  const loading = overview.loading && !overview.data;
  const failed = overview.error;

  return (
    <div className="space-y-6">
      <div className={cx("grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4")}>
        <MetricCard
          label="Average order value"
          icon={ShoppingBag}
          loading={loading}
          value={failed || !cur ? "—" : formatINR(cur.aov)}
          hint={cur ? `${cur.orders} paid ${cur.orders === 1 ? "order" : "orders"}` : undefined}
          delta={cur ? { current: cur.aov, previous: prev?.aov } : undefined}
        />
        <MetricCard
          label="Customer lifetime value"
          icon={IndianRupee}
          tone="green"
          loading={loading}
          value={failed || !cur ? "—" : formatINR(cur.clv)}
          hint="Avg lifetime spend per buyer"
          delta={cur ? { current: cur.clv, previous: prev?.clv } : undefined}
        />
        <MetricCard
          label="Repeat purchase rate"
          icon={Repeat}
          tone="amber"
          loading={loading}
          value={failed || !cur ? "—" : `${cur.repeat_rate}%`}
          hint={cur ? `${cur.repeat_customers} of ${cur.customers} buyers ordered 2+ times` : undefined}
          delta={cur ? { current: cur.repeat_rate, previous: prev?.repeat_rate } : undefined}
        />
        <MetricCard
          label="Purchasing customers"
          icon={Users}
          loading={loading}
          value={failed || !cur ? "—" : cur.customers}
          hint={cur ? `${cur.avg_orders_per_customer} lifetime orders each, on average` : undefined}
          delta={cur ? { current: cur.customers, previous: prev?.customers } : undefined}
        />
      </div>
      {failed && (
        <p className="text-sm text-red-600" role="alert">
          Couldn’t load the headline metrics: {failed}{" "}
          <button type="button" className="underline" onClick={overview.reload}>
            Try again
          </button>
        </p>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="xl:col-span-2 min-w-0">
          <Rankings customers={customers} />
        </div>
        <Segmentation customers={customers} />
        <Retention customers={customers} range={range} />
      </div>
    </div>
  );
}
