import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ExternalLink, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { deleteProduct } from "../../lib/products";
import { getCategories, type CategoryRow } from "../../lib/categories";
import { getSettings, readLowStockThreshold, DEFAULT_LOW_STOCK_THRESHOLD } from "../../lib/settings";
import { errorMessage, formatINR } from "../../lib/adminData";
import { ProductForm } from "../components/ProductForm";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  SkeletonRows,
  SortableTh,
  StatCard,
  StockBadge,
  Td,
  Th,
  TextInput,
  cx,
  useToast,
} from "../ui";

type StockFilter = "all" | "in" | "low" | "out";
type SortKey = "newest" | "name" | "price" | "stock";

export const PRODUCT_TABS = [
  { to: "/admin/products", label: "Products", end: true },
  { to: "/admin/reviews", label: "Reviews" },
];

function Thumb({ src, name }: { src?: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="h-12 w-12 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center flex-shrink-0">
        <Package size={18} className="text-gray-300" />
      </div>
    );
  }
  return <img src={src} alt={name} onError={() => setFailed(true)} className="h-12 w-12 rounded-lg object-cover border border-gray-200 flex-shrink-0" />;
}

export function ProductsPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [threshold, setThreshold] = useState(DEFAULT_LOW_STOCK_THRESHOLD);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "newest", dir: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [form, setForm] = useState<{ product: any | null } | null>(null);
  const [deleting, setDeleting] = useState<any | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabaseAdmin.from("products").select("*, categories ( id, name )");
      if (err) throw err;
      setProducts(data || []);
    } catch (e) {
      setError(errorMessage(e, "Failed to load products."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    getCategories().then(setCategories).catch(() => {});
    getSettings(supabaseAdmin).then((s) => setThreshold(readLowStockThreshold(s))).catch(() => {});
  }, [load]);

  // /admin/products?new=1 (from the dashboard quick action) opens the form.
  useEffect(() => {
    if (params.get("new") === "1") {
      setForm({ product: null });
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  useEffect(() => setPage(1), [search, stockFilter, categoryFilter, minPrice, maxPrice, sort, pageSize]);

  const qtyOf = (p: any) => Number(p.stock ?? p.stock_quantity ?? 0);

  const summary = useMemo(() => {
    const out = products.filter((p) => qtyOf(p) <= 0).length;
    const low = products.filter((p) => qtyOf(p) > 0 && qtyOf(p) <= threshold).length;
    const value = products.reduce((s, p) => s + (Number(p.price) || 0) * Math.max(0, qtyOf(p)), 0);
    return { total: products.length, out, low, value };
  }, [products, threshold]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPrice === "" ? null : Number(minPrice);
    const max = maxPrice === "" ? null : Number(maxPrice);
    const list = products.filter((p) => {
      const qty = qtyOf(p);
      if (stockFilter === "in" && qty <= threshold) return false;
      if (stockFilter === "low" && !(qty > 0 && qty <= threshold)) return false;
      if (stockFilter === "out" && qty > 0) return false;
      if (categoryFilter !== "all" && p.category_id !== categoryFilter) return false;
      const price = Number(p.price) || 0;
      if (min !== null && price < min) return false;
      if (max !== null && price > max) return false;
      if (!q) return true;
      return [p.name, p.categories?.name, p.sku, p.id].some((v) => (v ?? "").toString().toLowerCase().includes(q));
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "name": return (a.name || "").localeCompare(b.name || "") * dir;
        case "price": return ((Number(a.price) || 0) - (Number(b.price) || 0)) * dir;
        case "stock": return (qtyOf(a) - qtyOf(b)) * dir;
        default: return (new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()) * dir;
      }
    });
  }, [products, search, stockFilter, categoryFilter, minPrice, maxPrice, sort, threshold]);

  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const hasFilters = !!search || stockFilter !== "all" || categoryFilter !== "all" || minPrice !== "" || maxPrice !== "";

  function clearFilters() {
    setSearch(""); setStockFilter("all"); setCategoryFilter("all"); setMinPrice(""); setMaxPrice("");
  }
  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteProduct(deleting.id);
      setProducts((prev) => prev.filter((p) => p.id !== deleting.id));
      toast.success(`“${deleting.name}” deleted.`);
      setDeleting(null);
    } catch (e) {
      toast.error(`Couldn’t delete the product. ${errorMessage(e)}`);
    } finally {
      setDeleteBusy(false);
    }
  }

  const rowActions = (p: any) => (
    <div className="flex items-center justify-end gap-0.5">
      {p.slug && (
        <Link to={`/product/${p.slug}`} target="_blank" rel="noreferrer" title="View in store" aria-label="View in store" className="p-2 rounded-lg text-gray-500 hover:bg-gray-100">
          <ExternalLink size={18} />
        </Link>
      )}
      <IconButton icon={Pencil} label="Edit product" tone="edit" onClick={() => setForm({ product: p })} />
      <IconButton icon={Trash2} label="Delete product" tone="delete" onClick={() => setDeleting(p)} />
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Products"
        description="Add, edit and organise everything you sell."
        tabs={PRODUCT_TABS}
        actions={<Button icon={Plus} onClick={() => setForm({ product: null })}>Add product</Button>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard label="Products" value={summary.total} />
        <StatCard label="Low stock" value={summary.low} tone="amber" hint={`${threshold} or fewer`} />
        <StatCard label="Out of stock" value={summary.out} tone="red" />
        <StatCard label="Stock value" value={formatINR(summary.value)} hint="Price × units" />
      </div>

      <Card padded={false}>
        <div className="p-4 space-y-3 border-b border-gray-200">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_14rem] gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Search by name, category or SKU" />
            <Select aria-label="Category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {([["all", "All"], ["in", "In stock"], ["low", "Low stock"], ["out", "Out of stock"]] as [StockFilter, string][]).map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={stockFilter === v}
                onClick={() => setStockFilter(v)}
                className={cx("px-3 py-1.5 rounded-full text-sm border transition-colors", stockFilter === v ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50")}
              >
                {label}
              </button>
            ))}
            <div className="flex items-center gap-2 sm:ml-auto">
              <TextInput aria-label="Minimum price" type="number" min="0" placeholder="Min ₹" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="!w-24 !py-1.5" />
              <span className="text-gray-400">–</span>
              <TextInput aria-label="Maximum price" type="number" min="0" placeholder="Max ₹" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="!w-24 !py-1.5" />
              <Button variant="secondary" size="sm" onClick={clearFilters} disabled={!hasFilters}>Clear</Button>
            </div>
          </div>
        </div>

        {loading ? (
          <SkeletonRows />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Package}
            title={products.length === 0 ? "No products yet" : "No products match these filters"}
            message={products.length === 0 ? "Add your first product to start selling." : "Try a different search or clear the filters."}
            action={products.length === 0 ? <Button icon={Plus} onClick={() => setForm({ product: null })}>Add product</Button> : <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
          />
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <SortableTh label="Product" active={sort.key === "name"} direction={sort.dir} onClick={() => toggleSort("name")} />
                    <Th>Category</Th>
                    <SortableTh label="Price" align="right" active={sort.key === "price"} direction={sort.dir} onClick={() => toggleSort("price")} />
                    <SortableTh label="Stock" align="right" active={sort.key === "stock"} direction={sort.dir} onClick={() => toggleSort("stock")} />
                    <Th>Status</Th>
                    <Th align="right">Actions</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <Td className="max-w-xs">
                        <div className="flex items-center gap-3 min-w-0">
                          <Thumb src={p.image} name={p.name} />
                          <span className="font-medium text-gray-900 truncate" title={p.name}>{p.name}</span>
                        </div>
                      </Td>
                      <Td>{p.categories?.name || "—"}</Td>
                      <Td align="right" className="tabular-nums whitespace-nowrap">
                        {formatINR(p.price)}
                        {Number(p.discount_percent) > 0 && <span className="block text-xs text-green-700">{p.discount_percent}% off</span>}
                      </Td>
                      <Td align="right" className="tabular-nums">{qtyOf(p)}</Td>
                      <Td><StockBadge qty={qtyOf(p)} lowThreshold={threshold} /></Td>
                      <Td align="right">{rowActions(p)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-gray-100">
              {rows.map((p) => (
                <li key={p.id} className="p-4">
                  <div className="flex gap-3">
                    <Thumb src={p.image} name={p.name} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-gray-900 truncate">{p.name}</p>
                      <p className="text-xs text-gray-500">{p.categories?.name || "No category"}</p>
                      <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                        <span className="font-semibold tabular-nums">{formatINR(p.price)}</span>
                        <StockBadge qty={qtyOf(p)} lowThreshold={threshold} />
                        <span className="text-xs text-gray-500">{qtyOf(p)} units</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2">{rowActions(p)}</div>
                </li>
              ))}
            </ul>

            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPage={setPage} onPageSize={setPageSize} />
          </>
        )}
      </Card>

      {form && (
        <ProductForm
          // Remount per product so form state never leaks between products.
          key={form.product?.id ?? "new"}
          product={form.product}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Delete this product?"
        message={<>“{deleting?.name}” and all of its images will be permanently deleted. Existing orders keep their own record of what was bought.</>}
        confirmLabel="Delete product"
        loading={deleteBusy}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
