import { useMemo, useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { pctChange, truncate } from "../../../lib/analytics";
import { Card, CardTitle, EmptyState, ErrorState, SortableTh, cx, type Tone } from "../../ui";
import type { Query } from "./useAnalyticsData";
export const COLORS = {
  primary: "#2563eb",
  primarySoft: "#93c5fd",
  primaryDark: "#1e3a8a",
  previous: "#cbd5e1",
  neutral: "#64748b",
  grid: "#e5e7eb",
  axis: "#6b7280",
};

export const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid #e5e7eb",
  boxShadow: "0 2px 8px rgba(15, 23, 42, 0.08)",
  fontSize: 12,
};

export const AXIS_TICK = { fontSize: 12, fill: COLORS.axis };
export function SectionHeading({
  id,
  icon: Icon,
  title,
  description,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div id={id} className="scroll-mt-24 flex items-start gap-3">
      <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600 flex-shrink-0">
        <Icon size={20} />
      </div>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
        <p className="text-sm text-gray-500 mt-0.5">{description}</p>
      </div>
    </div>
  );
}
export function Panel({
  title,
  description,
  action,
  query,
  empty,
  emptyTitle = "No data for this period",
  emptyMessage = "There are no paid orders in the selected date range.",
  className,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  query: Query<unknown>;
  empty?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  className?: string;
  children: ReactNode;
}) {
  let body: ReactNode;
  if (query.error) {
    body = <ErrorState message={query.error} onRetry={query.reload} />;
  } else if (query.loading && !query.data) {
    body = (
      <div className="space-y-3" aria-hidden>
        <div className="skeleton h-4 w-1/3" />
        <div className="skeleton h-56 w-full" />
      </div>
    );
  } else if (empty) {
    body = <EmptyState title={emptyTitle} message={emptyMessage} />;
  } else {
    body = (
      <div className={cx("transition-opacity", query.loading && "opacity-50")} aria-busy={query.loading}>
        {children}
      </div>
    );
  }

  return (
    <Card className={cx("min-w-0", className)}>
      <CardTitle title={title} description={description} action={action} />
      {body}
    </Card>
  );
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex bg-gray-100 rounded-lg p-1 flex-wrap" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
            value === o.value ? "bg-white text-blue-700 shadow-sm" : "text-gray-500 hover:text-gray-800"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ChartBox({ height = 288, children }: { height?: number; children: ReactNode }) {
  return (
    <div className="min-w-0 w-full" style={{ height }}>
      {children}
    </div>
  );
}
export function DeltaBadge({
  current,
  previous,
  suffix = "vs previous period",
}: {
  current: number;
  previous: number | null | undefined;
  suffix?: string;
}) {
  if (previous === null || previous === undefined) return null;
  const change = pctChange(current, previous);
  if (change === null) {
    return (
      <p className="text-xs text-gray-400 mt-1">
        {current > 0 ? "Previous period: 0" : "No change"}
      </p>
    );
  }
  const up = change > 0;
  const flat = change === 0;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <p
      className={cx(
        "text-xs mt-1 inline-flex items-center gap-1 font-medium",
        flat ? "text-gray-500" : up ? "text-green-600" : "text-red-600"
      )}
    >
      <Icon size={14} />
      {Math.abs(change)}% <span className="font-normal text-gray-400">{suffix}</span>
    </p>
  );
}

const ICON_TONES: Record<Tone, string> = {
  green: "bg-green-50 text-green-600",
  amber: "bg-amber-50 text-amber-600",
  red: "bg-red-50 text-red-600",
  blue: "bg-blue-50 text-blue-600",
  gray: "bg-gray-100 text-gray-500",
};

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "blue",
  loading,
  delta,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: Tone;
  loading?: boolean;
  delta?: { current: number; previous: number | null | undefined };
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-soft p-4 sm:p-5 min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-gray-500 truncate">{label}</p>
          {loading ? (
            <div className="skeleton h-8 w-24 mt-2" aria-hidden />
          ) : (
            <p className="text-2xl font-semibold text-gray-900 mt-1 truncate tabular-nums">{value}</p>
          )}
          {!loading && delta && <DeltaBadge current={delta.current} previous={delta.previous} />}
          {!loading && hint && (
            <p className="text-xs text-gray-400 mt-1 truncate" title={hint}>
              {hint}
            </p>
          )}
        </div>
        {Icon && (
          <div className={cx("p-2.5 rounded-lg flex-shrink-0", ICON_TONES[tone])}>
            <Icon size={20} />
          </div>
        )}
      </div>
    </div>
  );
}export interface RankDatum {
  label: string;
  value: number;
  [extra: string]: string | number | null | undefined;
}

/** Horizontal bar chart used for customer and category rankings. */
export function RankingBar({
  data,
  format,
  color = COLORS.primary,
  height,
  ariaLabel,
  valueName,
  tooltipExtra,
  labelKey,
  rightMargin = 64,
}: {
  data: RankDatum[];
  format: (v: number) => string;
  color?: string;
  height?: number;
  ariaLabel: string;
  valueName: string;
  tooltipExtra?: (d: RankDatum) => string | null;
    labelKey?: string;
  rightMargin?: number;
}) {
  const h = height ?? Math.max(180, data.length * 38 + 24);
  return (
    <div role="img" aria-label={ariaLabel}>
      <ChartBox height={h}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: rightMargin, top: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={COLORS.grid} />
            <XAxis type="number" tick={AXIS_TICK} tickFormatter={(v) => format(Number(v))} allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="label"
              width={112}
              tick={AXIS_TICK}
              tickFormatter={(v) => truncate(String(v), 16)}
              interval={0}
            />
            <Tooltip
              cursor={{ fill: "#f3f4f6" }}
              contentStyle={TOOLTIP_STYLE}
              formatter={(v) => [format(Number(v)), valueName]}
              labelFormatter={(label, payload) => {
                const row = payload?.[0]?.payload as RankDatum | undefined;
                const extra = row && tooltipExtra ? tooltipExtra(row) : null;
                return extra ? `${label} · ${extra}` : String(label);
              }}
            />
            <Bar dataKey="value" name={valueName} fill={color} radius={[0, 4, 4, 0]} maxBarSize={22}>
              <LabelList
                dataKey={labelKey ?? "value"}
                position="right"
                formatter={labelKey ? undefined : (v) => format(Number(v))}
                style={{ fontSize: 11, fill: "#374151" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartBox>
    </div>
  );
}
export type SortDir = "asc" | "desc";
export function useSortable<T>(
  rows: T[],
  initialKey: keyof T,
  initialDir: SortDir = "desc"
) {
  const [key, setKey] = useState<keyof T>(initialKey);
  const [dir, setDir] = useState<SortDir>(initialDir);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      // nulls always sink to the bottom regardless of direction
      if (av === null || av === undefined) return bv === null || bv === undefined ? 0 : 1;
      if (bv === null || bv === undefined) return -1;
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" });
      return dir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [rows, key, dir]);

  function toggle(next: keyof T, defaultDir: SortDir = "desc") {
    if (next === key) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setKey(next);
      setDir(defaultDir);
    }
  }

  function header(label: string, field: keyof T, align: "left" | "right" = "left", defaultDir: SortDir = "desc") {
    return (
      <SortableTh
        label={label}
        active={key === field}
        direction={dir}
        align={align}
        onClick={() => toggle(field, defaultDir)}
      />
    );
  }
  return { sorted, header };
}export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto -mx-4 sm:-mx-5">
      <table className="w-full min-w-[520px] text-sm">{children}</table>
    </div>
  );
}
