import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, Users } from "lucide-react";
import { getCustomers, type CustomerRecord } from "../../lib/customers";
import { errorMessage, formatDate, formatINR } from "../../lib/adminData";
import { CustomerDetails } from "../components/CustomerDetails";
import {
  Badge, Button, Card, EmptyState, ErrorState, IconButton, PageHeader, Pagination, SearchInput, Select, SkeletonRows, SortableTh, Td, Th,
} from "../ui";

type SortKey = "name" | "orders" | "spent" | "last";

export function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<"all" | "account" | "guest">("all");
  const [ordersFilter, setOrdersFilter] = useState<"all" | "with" | "without">("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "last", dir: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<CustomerRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCustomers(await getCustomers());
    } catch (e) {
      setError(errorMessage(e, "Failed to load customers."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => setPage(1), [search, kind, ordersFilter, sort, pageSize]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (kind !== "all" && c.kind !== kind) return false;
      if (ordersFilter === "with" && c.orderCount === 0) return false;
      if (ordersFilter === "without" && c.orderCount > 0) return false;
      if (!q) return true;
      return [c.name, c.email, c.phone].some((v) => (v ?? "").toLowerCase().includes(q));
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "name": return (a.name || a.email).localeCompare(b.name || b.email) * dir;
        case "orders": return (a.orderCount - b.orderCount) * dir;
        case "spent": return (a.totalSpent - b.totalSpent) * dir;
        default: return ((a.lastOrder ?? "").localeCompare(b.lastOrder ?? "")) * dir;
      }
    });
  }, [customers, search, kind, ordersFilter, sort]);
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const hasFilters = !!search || kind !== "all" || ordersFilter !== "all";
  const clear = () => { setSearch(""); setKind("all"); setOrdersFilter("all"); };
  const toggle = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));

  return (
    <div>
      <PageHeader title="Customers" description="Everyone who shops with you: registered customers and guests, with their order history." />
      <Card padded={false}>
        <div className="p-4 grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-gray-200">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or phone" />
          <Select aria-label="Customer type" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="all">All customers</option><option value="account">Registered</option><option value="guest">Guests</option>
          </Select>
          <Select aria-label="Orders" value={ordersFilter} onChange={(e) => setOrdersFilter(e.target.value as typeof ordersFilter)}>
            <option value="all">Any orders</option><option value="with">Has ordered</option><option value="without">Never ordered</option>
          </Select>
          <Button variant="secondary" onClick={clear} disabled={!hasFilters}>Clear filters</Button>
        </div>
        {loading ? <SkeletonRows /> : error ? <ErrorState message={error} onRetry={load} /> : filtered.length === 0 ? (
          <EmptyState icon={Users} title={customers.length === 0 ? "No customers yet" : "No customers match"} message={customers.length === 0 ? "Customers appear here after they register or place an order." : "Try a different search or clear the filters."} action={hasFilters ? <Button variant="secondary" onClick={clear}>Clear filters</Button> : undefined} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <SortableTh label="Customer" active={sort.key === "name"} direction={sort.dir} onClick={() => toggle("name")} />
                    <Th className="hidden md:table-cell">Phone</Th>
                    <SortableTh label="Orders" align="right" active={sort.key === "orders"} direction={sort.dir} onClick={() => toggle("orders")} />
                    <SortableTh label="Total spent" align="right" active={sort.key === "spent"} direction={sort.dir} onClick={() => toggle("spent")} />
                    <SortableTh label="Last order" active={sort.key === "last"} direction={sort.dir} onClick={() => toggle("last")} />
                    <Th align="right">Actions</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.map((c) => (
                    <tr key={c.key} className="hover:bg-gray-50">
                      <Td className="max-w-[16rem]">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="min-w-0"><p className="font-medium text-gray-900 truncate">{c.name || "—"}</p><p className="text-xs text-gray-500 truncate">{c.email}</p></div>
                          {c.kind === "guest" && <Badge tone="gray" dot={false}>Guest</Badge>}
                        </div>
                      </Td>
                      <Td className="hidden md:table-cell whitespace-nowrap">{c.phone || "—"}</Td>
                      <Td align="right" className="tabular-nums">{c.orderCount}</Td>
                      <Td align="right" className="tabular-nums whitespace-nowrap">{formatINR(c.totalSpent)}</Td>
                      <Td className="whitespace-nowrap">{formatDate(c.lastOrder)}</Td>
                      <Td align="right"><IconButton icon={Eye} label="View customer" tone="edit" onClick={() => setSelected(c)} /></Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPage={setPage} onPageSize={setPageSize} />
          </>
        )}
      </Card>
      <CustomerDetails customer={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
