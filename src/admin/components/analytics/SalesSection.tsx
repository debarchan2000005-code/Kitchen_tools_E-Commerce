import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compactINR, monthLabel, type AovMethodRow, type PeakDay, type SalesData } from "../../../lib/analytics";
import type { ResolvedRange } from "../../../lib/analyticsRange";
import { formatINR } from "../../../lib/adminData";
import { Td } from "../../ui";
import {
  AXIS_TICK,
  COLORS,
  ChartBox,
  DeltaBadge,
  Panel,
  SegmentedControl,
  TOOLTIP_STYLE,
  TableWrap,
  useSortable,
} from "./shared";
import type { Query } from "./useAnalyticsData";

type Metric = "revenue" | "orders";
const METRIC_OPTIONS: { value: Metric; label: string }[] = [
  { value: "revenue", label: "Revenue" },
  { value: "orders", label: "Orders" },
];

const fmt = (metric: Metric) => (metric === "revenue" ? (v: number) => formatINR(v) : (v: number) => String(v));
const tick = (metric: Metric) => (metric === "revenue" ? (v: number) => compactINR(v) : (v: number) => String(v));

function Weekday({ sales }: { sales: Query<SalesData> }) {
  const [metric, setMetric] = useState<Metric>("revenue");
  const rows = sales.data?.weekday ?? [];
  const max = Math.max(0, ...rows.map((r) => r[metric]));
  const hasData = (sales.data?.total_orders ?? 0) > 0;

  return (
    <Panel
      title="Sales by weekday"
      description="Paid orders grouped by the day of the week they were placed (IST). The busiest day is highlighted."
      action={<SegmentedControl label="Weekday metric" options={METRIC_OPTIONS} value={metric} onChange={setMetric} />}
      query={sales}
      empty={!hasData}
    >
      <div role="img" aria-label={`Bar chart of ${metric} by weekday`}>
        <ChartBox height={288}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
              <XAxis dataKey="label" tick={AXIS_TICK} />
              <YAxis tick={AXIS_TICK} width={56} allowDecimals={false} tickFormatter={(v) => tick(metric)(Number(v))} />
              <Tooltip
                cursor={{ fill: "#f3f4f6" }}
                contentStyle={TOOLTIP_STYLE}
                formatter={(v) => [fmt(metric)(Number(v)), metric === "revenue" ? "Revenue" : "Orders"]}
              />
              <Bar dataKey={metric} name={metric === "revenue" ? "Revenue" : "Orders"} radius={[4, 4, 0, 0]} maxBarSize={44}>
                {rows.map((r) => (
                  <Cell key={r.dow} fill={max > 0 && r[metric] === max ? COLORS.primaryDark : COLORS.primary} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartBox>
      </div>
    </Panel>
  );
}

function Monthly({ sales }: { sales: Query<SalesData> }) {
  const [metric, setMetric] = useState<Metric>("revenue");
  const rows = useMemo(() => (sales.data?.monthly ?? []).map((m) => ({ ...m, label: monthLabel(m.month) })), [sales.data]);
  const hasData = (sales.data?.total_orders ?? 0) > 0;

  return (
    <Panel
      title="Sales by month"
      description="Paid orders per calendar month within the selected range (IST)."
      action={<SegmentedControl label="Monthly metric" options={METRIC_OPTIONS} value={metric} onChange={setMetric} />}
      query={sales}
      empty={!hasData}
    >
      <div role="img" aria-label={`Bar chart of ${metric} by month`}>
        <ChartBox height={288}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
              <XAxis dataKey="label" tick={AXIS_TICK} interval="preserveStartEnd" minTickGap={12} />
              <YAxis tick={AXIS_TICK} width={56} allowDecimals={false} tickFormatter={(v) => tick(metric)(Number(v))} />
              <Tooltip
                cursor={{ fill: "#f3f4f6" }}
                contentStyle={TOOLTIP_STYLE}
                formatter={(v) => [fmt(metric)(Number(v)), metric === "revenue" ? "Revenue" : "Orders"]}
              />
              <Bar dataKey={metric} name={metric === "revenue" ? "Revenue" : "Orders"} fill={COLORS.primary} radius={[4, 4, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </ChartBox>
      </div>
    </Panel>
  );
}

function AovTable({ rows, compare }: { rows: AovMethodRow[]; compare: boolean }) {
  const { sorted, header } = useSortable(rows, "current_aov", "desc");
  return (
    <TableWrap>
      <thead>
        <tr>
          {header("Payment method", "method", "left", "asc")}
          {header("AOV", "current_aov", "right")}
          {header("Orders", "current_orders", "right")}
          {compare && header("Previous AOV", "previous_aov", "right")}
          {compare && header("Previous orders", "previous_orders", "right")}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {sorted.map((r) => (
          <tr key={r.method} className={r.method === "All orders" ? "bg-gray-50/60" : undefined}>
            <Td className="font-medium text-gray-900">{r.method}</Td>
            <Td align="right" className="tabular-nums">
              {r.current_aov === null ? "—" : formatINR(r.current_aov)}
              {compare && r.current_aov !== null && r.previous_aov !== null && (
                <span className="block"><DeltaBadge current={r.current_aov} previous={r.previous_aov} suffix="" /></span>
              )}
            </Td>
            <Td align="right" className="tabular-nums">{r.current_orders}</Td>
            {compare && <Td align="right" className="tabular-nums">{r.previous_aov === null ? "—" : formatINR(r.previous_aov)}</Td>}
            {compare && <Td align="right" className="tabular-nums">{r.previous_orders}</Td>}
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function AovComparison({ sales, range }: { sales: Query<SalesData>; range: ResolvedRange }) {
  const compare = !!range.prevFrom;
  const rows = sales.data?.aov_by_method ?? [];
  const chart = rows
    .filter((r) => r.current_orders > 0 || r.previous_orders > 0)
    .map((r) => ({ method: r.method, current: r.current_aov ?? 0, previous: r.previous_aov ?? 0 }));
  const hasData = (sales.data?.total_orders ?? 0) > 0 || rows.some((r) => r.previous_orders > 0);

  return (
    <Panel
      title="Average order value comparison"
      description={compare ? "AOV overall and by payment method, this period versus the previous one." : "AOV overall and by payment method."}
      query={sales}
      empty={!hasData}
    >
      <div role="img" aria-label="Grouped bar chart of average order value by payment method">
        <ChartBox height={240}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
              <XAxis dataKey="method" tick={AXIS_TICK} />
              <YAxis tick={AXIS_TICK} width={56} tickFormatter={(v) => compactINR(Number(v))} />
              <Tooltip cursor={{ fill: "#f3f4f6" }} contentStyle={TOOLTIP_STYLE} formatter={(v, name) => [formatINR(Number(v)), name]} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="current" name="This period" fill={COLORS.primary} radius={[4, 4, 0, 0]} maxBarSize={36} />
              {compare && <Bar dataKey="previous" name="Previous period" fill={COLORS.previous} radius={[4, 4, 0, 0]} maxBarSize={36} />}
            </BarChart>
          </ResponsiveContainer>
        </ChartBox>
      </div>
      <div className="mt-4 border-t border-gray-100 pt-2">
        <AovTable rows={rows} compare={compare} />
      </div>
    </Panel>
  );
}

function PeakTable({ rows }: { rows: PeakDay[] }) {
  const { sorted, header } = useSortable(rows, "revenue", "desc");
  return (
    <TableWrap>
      <thead>
        <tr>
          {header("Date", "date", "left", "desc")}
          {header("Weekday", "weekday", "left", "asc")}
          {header("Revenue", "revenue", "right")}
          {header("Orders", "orders", "right")}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {sorted.map((r) => (
          <tr key={r.date}>
            <Td className="font-medium text-gray-900 whitespace-nowrap">
              {new Date(`${r.date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })}
            </Td>
            <Td>{r.weekday}</Td>
            <Td align="right" className="tabular-nums font-medium">{formatINR(r.revenue)}</Td>
            <Td align="right" className="tabular-nums">{r.orders}</Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function PeakDays({ sales }: { sales: Query<SalesData> }) {
  const d = sales.data;
  return (
    <Panel
      title="Peak purchasing days"
      description="The five highest-revenue days in the selected period."
      query={sales}
      empty={!d || d.peak_days.length === 0}
    >
      {d && <PeakTable rows={d.peak_days} />}
    </Panel>
  );
}

function Patterns({ sales }: { sales: Query<SalesData> }) {
  const d = sales.data;
  const dist = d?.patterns.orders_per_customer ?? [];
  const buyers = dist.reduce((n, b) => n + b.customers, 0);

  return (
    <Panel
      title="Customer purchasing patterns"
      description="How often customers ordered within the selected period."
      query={sales}
      empty={!d || d.total_orders === 0}
    >
      {d && (
        <>
          <div role="img" aria-label="Bar chart of customers by number of orders in the period">
            <ChartBox height={220}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dist} margin={{ left: 0, right: 8, top: 8, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                  <XAxis dataKey="bucket" tick={AXIS_TICK} label={{ value: "Orders placed in period", position: "insideBottom", offset: -8, fontSize: 12, fill: COLORS.axis }} />
                  <YAxis tick={AXIS_TICK} width={36} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: "#f3f4f6" }}
                    contentStyle={TOOLTIP_STYLE}
                    labelFormatter={(l) => `${l} ${l === "1" ? "order" : "orders"}`}
                    formatter={(v) => [Number(v), "Customers"]}
                  />
                  <Bar dataKey="customers" name="Customers" fill={COLORS.primary} radius={[4, 4, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </ChartBox>
          </div>
          <dl className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Stat label="Buyers in period" value={String(buyers)} />
            <Stat label="Items per order" value={d.patterns.avg_items_per_order === null ? "—" : String(d.patterns.avg_items_per_order)} />
            <Stat
              label="Orders from returning buyers"
              value={d.patterns.repeat_order_share_pct === null ? "—" : `${d.patterns.repeat_order_share_pct}%`}
              hint="Not their first-ever order"
            />
          </dl>
        </>
      )}
    </Panel>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-gray-200 p-3 min-w-0">
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="text-xl font-semibold text-gray-900 mt-1 tabular-nums">{value}</dd>
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}

export function SalesSection({ sales, range }: { sales: Query<SalesData>; range: ResolvedRange }) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <Weekday sales={sales} />
      <Monthly sales={sales} />
      <AovComparison sales={sales} range={range} />
      <div className="space-y-6 min-w-0">
        <PeakDays sales={sales} />
      </div>
      <div className="xl:col-span-2 min-w-0">
        <Patterns sales={sales} />
      </div>
    </div>
  );
}
