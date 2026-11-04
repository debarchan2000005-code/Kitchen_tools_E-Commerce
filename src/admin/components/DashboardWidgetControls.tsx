import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import type { DashboardWidget } from "../../lib/dashboardWidgets";
import { Card, IconButton, Toggle } from "../ui";

// Only widgets the dashboard really renders are listed, so every control here
// does something.
export const WIDGET_LABELS: Record<string, string> = {
  kpi_revenue: "Paid revenue card",
  kpi_orders: "Total orders card",
  kpi_pending_payments: "Awaiting payment card",
  kpi_cancelled_orders: "Cancelled orders card",
  kpi_products: "Products card",
  kpi_customers: "Customers card",
  revenue_chart: "Revenue chart",
  recent_orders: "Recent orders",
  pending_payments: "Awaiting payment list",
  low_stock: "Low stock products",
  order_status_overview: "Orders by status",
  sales_overview: "Sales summary",
  quick_actions: "Quick actions",
};

interface Props {
  widgets: DashboardWidget[];
  onToggle: (key: string, enabled: boolean) => void;
  onMove: (key: string, dir: "up" | "down") => void;
}

export function DashboardWidgetControls({ widgets, onToggle, onMove }: Props) {
  const [open, setOpen] = useState(false);
  const ordered = [...widgets]
    .filter((w) => WIDGET_LABELS[w.widget_key])
    .sort((a, b) => a.display_order - b.display_order);

  if (ordered.length === 0) return null;

  return (
    <Card padded={false}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between px-4 sm:px-5 py-3.5 text-sm font-medium text-gray-800"
      >
        <span className="flex items-center gap-2">
          <SlidersHorizontal size={16} className="text-gray-500" /> Customize dashboard
        </span>
        <span className="text-gray-500 font-normal">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <ul className="border-t border-gray-200 divide-y divide-gray-100">
          {ordered.map((w, idx) => (
            <li key={w.widget_key} className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5">
              <span className="text-sm text-gray-800 truncate">{WIDGET_LABELS[w.widget_key]}</span>
              <div className="flex items-center gap-1 flex-shrink-0">
                <IconButton icon={ArrowUp} label="Move up" disabled={idx === 0} onClick={() => onMove(w.widget_key, "up")} />
                <IconButton icon={ArrowDown} label="Move down" disabled={idx === ordered.length - 1} onClick={() => onMove(w.widget_key, "down")} />
                <Toggle on={w.is_enabled} label={`Show ${WIDGET_LABELS[w.widget_key]}`} onChange={(v) => onToggle(w.widget_key, v)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
