import { useMemo, useState } from "react";
import { ArrowDownWideNarrow, ArrowUpWideNarrow, Package } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  compactINR,
  truncate,
  type CatalogueProduct,
  type ComparisonRow,
  type DecliningRow,
  type ProductsData,
  type ZeroSalesItem,
} from "../../../lib/analytics";
import type { ResolvedRange } from "../../../lib/analyticsRange";
import { formatDate, formatINR } from "../../../lib/adminData";
import { Badge, Td } from "../../ui";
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

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
function LeaderTable({ rows }: { rows: CatalogueProduct[] }) {
  const { sorted, header } = useSortable(rows, "rank", "asc");
  return (
    <TableWrap>
      <thead>
        <tr>
          {header("#", "rank", "left", "asc")}
          {header("Product", "name", "left", "asc")}
          {header("Category", "category", "left", "asc")}
          {header("Price", "price", "right")}
          {header("Stock", "stock", "right")}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {sorted.map((p) => (
          <tr key={`${p.rank}-${p.name}`}>
            <Td className="text-gray-400 tabular-nums">{p.rank}</Td>
            <Td className="font-medium text-gray-900">{p.name}</Td>
            <Td>{p.category}</Td>
            <Td align="right" className="tabular-nums font-medium">{formatINR(p.price)}</Td>
            <Td align="right" className="tabular-nums">{p.stock ?? "—"}</Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function PriceLeaderboard({ products }: { products: Query<ProductsData> }) {
  const [order, setOrder] = useState<"highest" | "lowest">("highest");
  const cat = products.data?.catalogue;
  const rows = cat ? (order === "highest" ? cat.highest : cat.lowest) : [];
  const chart: RankDatum[] = rows.slice(0, 10).map((p) => ({ label: p.name, value: p.price, category: p.category }));

  return (
    <Panel
      title="Product price leaderboard"
      description={
        cat
          ? `Ranked across all ${cat.count} catalogue products, whether or not they sold in the selected period.`
          : "Ranked across the whole catalogue."
      }
      action={
        <SegmentedControl
          label="Price order"
          value={order}
          onChange={setOrder}
          options={[
            { value: "highest", label: "Highest first" },
            { value: "lowest", label: "Lowest first" },
          ]}
        />
      }
      query={products}
      empty={rows.length === 0}
      emptyTitle="No products in the catalogue"
      emptyMessage="Add products to see the price ranking."
    >
      <RankingBar
        data={chart}
        format={compactINR}
        valueName="Price"
        color={order === "highest" ? COLORS.primary : COLORS.neutral}
        ariaLabel={`Top ${chart.length} ${order} priced products`}
        tooltipExtra={(r) => (typeof r.category === "string" ? r.category : null)}
      />
      <div className="mt-4 border-t border-gray-100 pt-2">
        <LeaderTable key={order} rows={rows} />
      </div>
    </Panel>
  );
}
function RevenueVsUnits({ products }: { products: Query<ProductsData> }) {
  const rows = (products.data?.revenue_vs_units ?? []).map((r) => ({ ...r, short: truncate(r.name, 14) }));
  return (
    <Panel
      title="Revenue versus units sold"
      description="Top products by paid revenue in the selected period. Bars use separate scales."
      query={products}
      empty={rows.length === 0}
      emptyMessage="No products were sold in the selected date range."
    >
      <div role="img" aria-label="Grouped bar chart comparing revenue and units sold per product">
        <ChartBox height={340}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
              <XAxis dataKey="short" tick={AXIS_TICK} interval={0} angle={-30} textAnchor="end" height={64} />
              <YAxis
                yAxisId="revenue"
                orientation="left"
                tick={AXIS_TICK}
                width={56}
                tickFormatter={(v) => compactINR(Number(v))}
              />
              <YAxis yAxisId="units" orientation="right" tick={AXIS_TICK} width={36} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: "#f3f4f6" }}
                contentStyle={TOOLTIP_STYLE}
                labelFormatter={(_, payload) => String(payload?.[0]?.payload?.name ?? "")}
                formatter={(v, name) => (name === "Revenue" ? [formatINR(Number(v)), name] : [Number(v), name])}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar yAxisId="revenue" dataKey="revenue" name="Revenue" fill={COLORS.primary} radius={[4, 4, 0, 0]} maxBarSize={26} />
              <Bar yAxisId="units" dataKey="units" name="Units sold" fill={COLORS.neutral} radius={[4, 4, 0, 0]} maxBarSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </ChartBox>
      </div>
    </Panel>
  );
}
function CategoryContribution({ products }: { products: Query<ProductsData> }) {
  const cats = products.data?.categories ?? [];
  const data: RankDatum[] = cats.map((c) => ({
    label: c.category,
    value: c.revenue,
    display: `${compactINR(c.revenue)} (${c.share_pct ?? 0}%)`,
    share: c.share_pct,
    prev: c.prev_revenue,
  }));
  return (
    <Panel
      title="Revenue contribution by category"
      description="Share of item revenue (excluding shipping) from paid orders in the selected period."
      query={products}
      empty={cats.length === 0}
      emptyMessage="No category revenue in the selected date range."
    >
      <RankingBar
        data={data}
        format={compactINR}
        valueName="Revenue"
        labelKey="display"
        rightMargin={104}
        ariaLabel="Revenue by product category"
        tooltipExtra={(d) =>
          products.data?.comparison_available ? `previous period ${formatINR(Number(d.prev ?? 0))}` : null
        }
      />
    </Panel>
  );
}
type CmpRow = ComparisonRow & { unit_change: number; revenue_change: number };

function ComparisonTable({ rows }: { rows: CmpRow[] }) {
  const { sorted, header } = useSortable(rows, "curr_units", "desc");
  return (
    <TableWrap>
      <thead>
        <tr>
          {header("Product", "name", "left", "asc")}
          {header("Units (prev)", "prev_units", "right")}
          {header("Units (now)", "curr_units", "right")}
          {header("Change", "unit_change", "right")}
          {header("Revenue (prev)", "prev_revenue", "right")}
          {header("Revenue (now)", "curr_revenue", "right")}
          {header("Change", "revenue_change", "right")}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {sorted.map((r) => (
          <tr key={r.name}>
            <Td className="font-medium text-gray-900">{r.name}</Td>
            <Td align="right" className="tabular-nums">{r.prev_units}</Td>
            <Td align="right" className="tabular-nums">{r.curr_units}</Td>
            <Td align="right" className={`tabular-nums ${r.unit_change < 0 ? "text-red-600" : r.unit_change > 0 ? "text-green-600" : ""}`}>
              {signed(r.unit_change)}
            </Td>
            <Td align="right" className="tabular-nums">{formatINR(r.prev_revenue)}</Td>
            <Td align="right" className="tabular-nums">{formatINR(r.curr_revenue)}</Td>
            <Td align="right" className={`tabular-nums ${r.revenue_change < 0 ? "text-red-600" : r.revenue_change > 0 ? "text-green-600" : ""}`}>
              {r.revenue_change > 0 ? "+" : ""}
              {formatINR(r.revenue_change)}
            </Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function unavailableText(range: ResolvedRange): { title: string; message: string } {
  return {
    title: "Comparison unavailable",
    message: range.isAllTime
      ? "All time has no previous period. Choose a bounded date range to compare."
      : "Turn on “Compare with previous period” in the date filter.",
  };
}

function PeriodComparison({ products, range }: { products: Query<ProductsData>; range: ResolvedRange }) {
  const d = products.data;
  const rows: CmpRow[] = useMemo(
    () =>
      (d?.comparison ?? []).map((r) => ({
        ...r,
        unit_change: r.curr_units - r.prev_units,
        revenue_change: Math.round((r.curr_revenue - r.prev_revenue) * 100) / 100,
      })),
    [d]
  );
  const chart = rows.map((r) => ({ ...r, short: truncate(r.name, 18) }));
  const unavailable = d ? !d.comparison_available : false;
  const note = unavailableText(range);

  return (
    <Panel
      title="Product sales: this period vs previous"
      description={
        range.prevLabel
          ? `Units sold in ${range.label} compared with ${range.prevLabel}.`
          : "Units sold compared with the previous equivalent period."
      }
      query={products}
      empty={unavailable || rows.length === 0}
      emptyTitle={unavailable ? note.title : "No product sales"}
      emptyMessage={unavailable ? note.message : "No products were sold in either period."}
    >
      <div role="img" aria-label="Grouped bar chart of units sold this period versus the previous period">
        <ChartBox height={Math.max(220, chart.length * 54 + 40)}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} layout="vertical" margin={{ left: 0, right: 24, top: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={COLORS.grid} />
              <XAxis type="number" tick={AXIS_TICK} allowDecimals={false} />
              <YAxis type="category" dataKey="short" width={112} tick={AXIS_TICK} interval={0} />
              <Tooltip
                cursor={{ fill: "#f3f4f6" }}
                contentStyle={TOOLTIP_STYLE}
                labelFormatter={(_, payload) => String(payload?.[0]?.payload?.name ?? "")}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="curr_units" name="This period" fill={COLORS.primary} radius={[0, 4, 4, 0]} maxBarSize={16} />
              <Bar dataKey="prev_units" name="Previous period" fill={COLORS.previous} radius={[0, 4, 4, 0]} maxBarSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </ChartBox>
      </div>
      <div className="mt-4 border-t border-gray-100 pt-2">
        <ComparisonTable rows={rows} />
      </div>
    </Panel>
  );
}
function DecliningTable({ rows }: { rows: DecliningRow[] }) {
  const { sorted, header } = useSortable(rows, "drop_units", "desc");
  return (
    <TableWrap>
      <thead>
        <tr>
          {header("Product", "name", "left", "asc")}
          {header("Category", "category", "left", "asc")}
          {header("Units (prev)", "prev_units", "right")}
          {header("Units (now)", "curr_units", "right")}
          {header("Change", "change_pct", "right", "asc")}
          {header("Revenue (now)", "curr_revenue", "right")}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {sorted.map((r) => (
          <tr key={r.name}>
            <Td className="font-medium text-gray-900">{r.name}</Td>
            <Td>{r.category}</Td>
            <Td align="right" className="tabular-nums">{r.prev_units}</Td>
            <Td align="right" className="tabular-nums">{r.curr_units}</Td>
            <Td align="right" className="tabular-nums text-red-600">
              {r.change_pct === null ? "—" : `${r.change_pct}%`}
            </Td>
            <Td align="right" className="tabular-nums">
              {formatINR(r.curr_revenue)}
              <span className="block text-xs text-gray-400">was {formatINR(r.prev_revenue)}</span>
            </Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function Declining({ products, range }: { products: Query<ProductsData>; range: ResolvedRange }) {
  const d = products.data;
  const unavailable = d ? !d.comparison_available : false;
  const note = unavailableText(range);
  return (
    <Panel
      title="Products with declining sales"
      description="Sold fewer units than in the previous period (largest drops first)."
      query={products}
      empty={unavailable || (d?.declining.length ?? 0) === 0}
      emptyTitle={unavailable ? note.title : "No declining products"}
      emptyMessage={unavailable ? note.message : "No product sold fewer units than in the previous period."}
    >
      {d && <DecliningTable rows={d.declining} />}
    </Panel>
  );
}
function ZeroTable({ rows }: { rows: ZeroSalesItem[] }) {
  const { sorted, header } = useSortable(rows, "last_sold_at", "asc");
  return (
    <TableWrap>
      <thead>
        <tr>
          {header("Product", "name", "left", "asc")}
          {header("Category", "category", "left", "asc")}
          {header("Price", "price", "right")}
          {header("Stock", "stock", "right")}
          {header("Last sold", "last_sold_at", "right", "asc")}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {sorted.map((p) => (
          <tr key={`${p.name}-${p.price}`}>
            <Td className="font-medium text-gray-900">{p.name}</Td>
            <Td>{p.category}</Td>
            <Td align="right" className="tabular-nums">{formatINR(p.price)}</Td>
            <Td align="right" className="tabular-nums">{p.stock ?? "—"}</Td>
            <Td align="right" className="whitespace-nowrap">{p.last_sold_at ? formatDate(p.last_sold_at) : "Never"}</Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function ZeroSales({ products }: { products: Query<ProductsData> }) {
  const z = products.data?.zero_sales;
  return (
    <Panel
      title="Products with zero sales"
      description="Catalogue products with no paid sale in the selected period."
      action={z ? <Badge tone={z.count > 0 ? "amber" : "green"} dot={false}>{z.count} of {products.data?.catalogue.count ?? 0}</Badge> : undefined}
      query={products}
      empty={!!z && z.count === 0}
      emptyTitle="Every product sold"
      emptyMessage="All catalogue products had at least one paid sale in this period."
    >
      {z && (
        <>
          <ZeroTable rows={z.items} />
          {z.count > z.items.length && (
            <p className="mt-3 text-xs text-gray-400">
              Showing {z.items.length} of {z.count} (never sold and longest unsold first).
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
export function ProductSection({ products, range }: { products: Query<ProductsData>; range: ResolvedRange }) {
  const cat = products.data?.catalogue;
  const loading = products.loading && !products.data;
  const dash = products.error ? "—" : undefined;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          label="Most expensive product"
          icon={ArrowUpWideNarrow}
          loading={loading}
          value={dash ?? (cat?.most_expensive ? formatINR(cat.most_expensive.price) : "—")}
          hint={cat?.most_expensive ? `${cat.most_expensive.name} · ${cat.most_expensive.category}` : undefined}
        />
        <MetricCard
          label="Least expensive product"
          icon={ArrowDownWideNarrow}
          tone="amber"
          loading={loading}
          value={dash ?? (cat?.least_expensive ? formatINR(cat.least_expensive.price) : "—")}
          hint={cat?.least_expensive ? `${cat.least_expensive.name} · ${cat.least_expensive.category}` : undefined}
        />
        <MetricCard
          label="Catalogue size"
          icon={Package}
          tone="gray"
          loading={loading}
          value={dash ?? (cat ? cat.count : "—")}
          hint={cat?.avg_price != null ? `Average price ${formatINR(cat.avg_price)} · all products` : undefined}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <RevenueVsUnits products={products} />
        <CategoryContribution products={products} />
        <div className="xl:col-span-2 min-w-0">
          <PeriodComparison products={products} range={range} />
        </div>
        <Declining products={products} range={range} />
        <ZeroSales products={products} />
        <div className="xl:col-span-2 min-w-0">
          <PriceLeaderboard products={products} />
        </div>
      </div>
    </div>
  );
}
