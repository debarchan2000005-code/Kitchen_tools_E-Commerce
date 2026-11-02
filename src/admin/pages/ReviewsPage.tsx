import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, MessageSquare, Star, Trash2 } from "lucide-react";
import { deleteReview, getReviews } from "../../lib/reviews";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { errorMessage, formatDate } from "../../lib/adminData";
import { PRODUCT_TABS } from "./ProductsPage";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  SkeletonRows,
  Td,
  Th,
  useToast,
} from "../ui";

function Stars({ value }: { value: number }) {
  const n = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={`${n} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={14} className={i < n ? "fill-current" : "text-gray-300"} />
      ))}
    </span>
  );
}

function Thumb({ src }: { src?: string | null }) {
  return src ? (
    <img src={src} alt="" className="h-10 w-10 rounded-lg border border-gray-200 object-cover flex-shrink-0" />
  ) : (
    <div className="h-10 w-10 rounded-lg border border-gray-200 bg-gray-50 flex-shrink-0" />
  );
}

export function ReviewsPage() {
  const toast = useToast();
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [rating, setRating] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [viewing, setViewing] = useState<any | null>(null);
  const [deleting, setDeleting] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReviews((await getReviews(supabaseAdmin)) || []);
    } catch (e) {
      setError(errorMessage(e, "Failed to load reviews."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => setPage(1), [search, rating, pageSize]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      if (rating !== "all" && Number(r.rating) !== Number(rating)) return false;
      if (!q) return true;
      return [r.products?.name, r.reviewer_name, r.title, r.comment].some((v) => (v ?? "").toString().toLowerCase().includes(q));
    });
  }, [reviews, search, rating]);
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteReview(deleting.id, supabaseAdmin);
      setReviews((prev) => prev.filter((r) => r.id !== deleting.id));
      toast.success("Review deleted.");
      setDeleting(null);
    } catch (e) {
      toast.error(`Couldn’t delete the review. ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Products" description="Read and moderate customer reviews." tabs={PRODUCT_TABS} />
      <Card padded={false}>
        <div className="p-4 grid grid-cols-1 md:grid-cols-[1fr_12rem] gap-3 border-b border-gray-200">
          <SearchInput value={search} onChange={setSearch} placeholder="Search product, customer or text" />
          <Select aria-label="Rating" value={rating} onChange={(e) => setRating(e.target.value)}>
            <option value="all">All ratings</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}
          </Select>
        </div>

        {loading ? <SkeletonRows /> : error ? <ErrorState message={error} onRetry={load} /> : filtered.length === 0 ? (
          <EmptyState icon={MessageSquare} title={reviews.length === 0 ? "No reviews yet" : "No reviews match"} message={reviews.length === 0 ? "Customer reviews will appear here." : "Try a different search or rating."} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr><Th>Product</Th><Th>Customer</Th><Th>Rating</Th><Th className="hidden lg:table-cell">Review</Th><Th>Date</Th><Th align="right">Actions</Th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <Td className="max-w-[14rem]"><div className="flex items-center gap-3 min-w-0"><Thumb src={r.products?.image} /><span className="truncate font-medium text-gray-900">{r.products?.name || "Deleted product"}</span></div></Td>
                      <Td>{r.reviewer_name}{r.is_verified_purchase && <div className="mt-1"><Badge tone="green">Verified</Badge></div>}</Td>
                      <Td><Stars value={r.rating} /></Td>
                      <Td className="hidden lg:table-cell max-w-xs"><p className="truncate text-gray-900">{r.title}</p><p className="truncate text-xs text-gray-500">{r.comment}</p></Td>
                      <Td className="whitespace-nowrap">{formatDate(r.created_at)}</Td>
                      <Td align="right">
                        <div className="flex justify-end gap-0.5">
                          <IconButton icon={Eye} label="View review" tone="edit" onClick={() => setViewing(r)} />
                          <IconButton icon={Trash2} label="Delete review" tone="delete" onClick={() => setDeleting(r)} />
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onPage={setPage} onPageSize={setPageSize} />
          </>
        )}
      </Card>

      <Modal
        open={!!viewing}
        title="Review"
        subtitle={viewing?.products?.name}
        onClose={() => setViewing(null)}
        footer={<><Button variant="danger" icon={Trash2} className="sm:mr-auto" onClick={() => { setDeleting(viewing); setViewing(null); }}>Delete review</Button><Button variant="secondary" onClick={() => setViewing(null)}>Close</Button></>}
      >
        {viewing && (
          <div className="space-y-3">
            <div className="flex items-center gap-3"><Thumb src={viewing.products?.image} /><div><p className="font-medium text-gray-900">{viewing.reviewer_name}</p><p className="text-xs text-gray-500">{formatDate(viewing.created_at, true)}</p></div></div>
            <div className="flex items-center gap-2"><Stars value={viewing.rating} />{viewing.is_verified_purchase && <Badge tone="green">Verified purchase</Badge>}</div>
            {viewing.title && <h3 className="font-semibold text-gray-900">{viewing.title}</h3>}
            <p className="text-sm text-gray-700 leading-6 whitespace-pre-wrap">{viewing.comment || "No written comment."}</p>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete this review?" message="It will be removed from the product page. This cannot be undone." confirmLabel="Delete review" loading={busy} onCancel={() => setDeleting(null)} onConfirm={confirmDelete} />
    </div>
  );
}
