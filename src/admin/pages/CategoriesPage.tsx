import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteCategory, getCategories, getCategoryProductCounts, type CategoryRow } from "../../lib/categories";
import { removeImageByUrl } from "../../lib/imageStorage";
import { errorMessage } from "../../lib/adminData";
import { CategoryForm } from "../components/CategoryForm";
import {
  Button, Card, ConfirmDialog, EmptyState, ErrorState, IconButton, PageHeader, Pagination, SearchInput, SkeletonRows, Td, Th, useToast,
} from "../ui";

export function CategoriesPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [form, setForm] = useState<{ category: CategoryRow | null } | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, c] = await Promise.all([getCategories(), getCategoryProductCounts().catch(() => ({}))]);
      setCategories(cats);
      setCounts(c);
    } catch (e) {
      setError(errorMessage(e, "Failed to load categories."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => setPage(1), [search, pageSize]);

  useEffect(() => {
    if (params.get("new") === "1") {
      setForm({ category: null });
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => !q || c.name?.toLowerCase().includes(q) || (c.description ?? "").toLowerCase().includes(q));
  }, [categories, search]);
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteCategory(deleting.id);
      await removeImageByUrl(deleting.image_url);
      setCategories((prev) => prev.filter((c) => c.id !== deleting.id));
      toast.success(`“${deleting.name}” deleted.`);
      setDeleting(null);
    } catch (e) {
      toast.error(`Couldn’t delete the category. ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  }

  const inUse = deleting ? counts[deleting.id] || 0 : 0;

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Group your products so customers can browse them."
        actions={<Button icon={Plus} onClick={() => setForm({ category: null })}>Add category</Button>}
      />
      <Card padded={false}>
        <div className="p-4 border-b border-gray-200">
          <SearchInput value={search} onChange={setSearch} placeholder="Search categories" className="max-w-md" />
        </div>
        {loading ? <SkeletonRows rows={5} /> : error ? <ErrorState message={error} onRetry={load} /> : filtered.length === 0 ? (
          <EmptyState
            icon={FolderTree}
            title={categories.length === 0 ? "No categories yet" : "No categories match"}
            message={categories.length === 0 ? "Create a category, then assign products to it." : "Try a different search."}
            action={categories.length === 0 ? <Button icon={Plus} onClick={() => setForm({ category: null })}>Add category</Button> : undefined}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr><Th>Category</Th><Th className="hidden md:table-cell">Description</Th><Th align="right">Products</Th><Th align="right">Actions</Th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <Td>
                        <div className="flex items-center gap-3 min-w-0">
                          {c.image_url ? <img src={c.image_url} alt="" className="h-12 w-12 rounded-lg object-cover border border-gray-200 flex-shrink-0" /> : <div className="h-12 w-12 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center flex-shrink-0 text-gray-300"><FolderTree size={18} /></div>}
                          <span className="font-medium text-gray-900 truncate">{c.name}</span>
                        </div>
                      </Td>
                      <Td className="hidden md:table-cell max-w-md"><p className="truncate text-gray-600">{c.description || "—"}</p></Td>
                      <Td align="right" className="tabular-nums">{counts[c.id] || 0}</Td>
                      <Td align="right">
                        <div className="flex justify-end gap-0.5">
                          <IconButton icon={Pencil} label="Edit category" tone="edit" onClick={() => setForm({ category: c })} />
                          <IconButton icon={Trash2} label="Delete category" tone="delete" onClick={() => setDeleting(c)} />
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

      {form && <CategoryForm key={form.category?.id ?? "new"} category={form.category} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}

      <ConfirmDialog
        open={!!deleting}
        title="Delete this category?"
        message={
          inUse > 0
            ? <>“{deleting?.name}” contains <b>{inUse}</b> product{inUse === 1 ? "" : "s"}. Depending on your database rules, deletion may be refused or those products may be left without a category. Move them first if unsure.</>
            : <>“{deleting?.name}” will be permanently deleted.</>
        }
        confirmLabel="Delete category"
        loading={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
