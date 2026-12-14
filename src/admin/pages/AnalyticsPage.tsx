import { useCallback, useMemo, useState } from "react";
import { BarChart3, Info, ShoppingBag, Users, CalendarRange } from "lucide-react";
import { PageHeader, Card } from "../ui";
import { DateRangeFilter } from "../components/analytics/DateRangeFilter";
import { CustomerSection } from "../components/analytics/CustomerSection";
import { ProductSection } from "../components/analytics/ProductSection";
import { SalesSection } from "../components/analytics/SalesSection";
import { SectionHeading } from "../components/analytics/shared";
import { useAnalyticsData } from "../components/analytics/useAnalyticsData";
import { DEFAULT_RANGE, resolveRange, type DateRangeState, type ResolvedRange } from "../../lib/analyticsRange";
import { getCustomerAnalytics, getOverview, getProductAnalytics, getSalesAnalytics } from "../../lib/analytics";

const EMPTY_RANGE: ResolvedRange = {
  key: "invalid",
  from: null,
  to: null,
  prevFrom: null,
  prevTo: null,
  label: "",
  prevLabel: null,
  isAllTime: false,
};

const TRACKING_GAPS: { metric: string; needs: string }[] = [
  {
    metric: "Product views and view-to-purchase conversion",
    needs: "A product_views event (product id, anonymous session id, timestamp) recorded when a product page opens.",
  },
  {
    metric: "Abandoned carts and purchase intent",
    needs:
      "Cart events (add, remove, checkout started) stored server-side. The cart currently lives only in each browser's localStorage, so nothing reaches the database.",
  },
  {
    metric: "Store conversion rate",
    needs: "Anonymous session or visit counts to use as the denominator for completed orders.",
  },
];

export function AnalyticsPage() {
  const [filter, setFilter] = useState<DateRangeState>(DEFAULT_RANGE);

  const resolved = useMemo(() => resolveRange(filter), [filter]);
  const range: ResolvedRange = resolved.ok ? resolved.range : EMPTY_RANGE;
  const rangeError = resolved.ok ? null : resolved.error;
  const valid = resolved.ok;

  const fetchOverview = useCallback(() => getOverview(range), [range.key]); 
  const fetchCustomers = useCallback(() => getCustomerAnalytics(range), [range.key]); 
  const fetchProducts = useCallback(() => getProductAnalytics(range), [range.key]);
  const fetchSales = useCallback(() => getSalesAnalytics(range), [range.key]); 

  const overview = useAnalyticsData(valid ? fetchOverview : null);
  const customers = useAnalyticsData(valid ? fetchCustomers : null);
  const products = useAnalyticsData(valid ? fetchProducts : null);
  const sales = useAnalyticsData(valid ? fetchSales : null);

  const refreshing = overview.loading || customers.loading || products.loading || sales.loading;
  const refreshAll = () => {
    overview.reload();
    customers.reload();
    products.reload();
    sales.reload();
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Analytics"
        description="Customer, product and sales-behaviour insights from paid orders. Cancelled orders are excluded."
      />

      <DateRangeFilter
        value={filter}
        onChange={setFilter}
        rangeLabel={rangeError ? "Select a date range" : range.label}
        compareLabel={range.prevLabel}
        error={rangeError}
        onRefresh={valid ? refreshAll : undefined}
        refreshing={refreshing}
      />

      <section aria-labelledby="customer-analytics" className="space-y-5">
        <SectionHeading
          id="customer-analytics"
          icon={Users}
          title="Customer analytics"
          description="Order value, lifetime value, loyalty and retention."
        />
        <CustomerSection overview={overview} customers={customers} range={range} />
      </section>

      <section aria-labelledby="product-analytics" className="space-y-5">
        <SectionHeading
          id="product-analytics"
          icon={ShoppingBag}
          title="Product analytics"
          description="Pricing, what sells, what doesn't, and how it is changing."
        />
        <ProductSection products={products} range={range} />
      </section>

      <section aria-labelledby="sales-analytics" className="space-y-5">
        <SectionHeading
          id="sales-analytics"
          icon={CalendarRange}
          title="Sales behaviour"
          description="When customers buy and how they behave."
        />
        <SalesSection sales={sales} range={range} />
      </section>

      <Card>
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600 flex-shrink-0">
            <Info size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-gray-900">Not available yet: tracking required</h2>
            <p className="text-sm text-gray-500 mt-1">
              These metrics are not shown because the data to calculate them is not collected, and they are not
              estimated.
            </p>
            <ul className="mt-3 space-y-3">
              {TRACKING_GAPS.map((g) => (
                <li key={g.metric} className="text-sm">
                  <p className="font-medium text-gray-800 flex items-center gap-2">
                    <BarChart3 size={14} className="text-gray-400" />
                    {g.metric}
                  </p>
                  <p className="text-gray-500 ml-6">{g.needs}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
