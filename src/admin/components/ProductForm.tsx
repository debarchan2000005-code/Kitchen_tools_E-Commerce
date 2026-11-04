import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImageIcon, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  addProduct,
  deleteProductImage,
  getProductImages,
  reorderGalleryImages,
  updateGalleryImage,
  updateProduct,
  uniqueProductSlug,
  uploadGalleryImages,
  uploadProductImage,
} from "../../lib/products";
import { getCategories, type CategoryRow } from "../../lib/categories";
import { errorMessage, toSlug } from "../../lib/adminData";
import { fetchImageAsFile } from "../../lib/imageStorage";
import { Button, ConfirmDialog, Field, InlineMessage, Modal, Select, TextArea, TextInput, useToast } from "../ui";
import { ImageField, useImageDraft } from "./ImageField";
import { ImageCropper } from "./ImageCropper";

const DESCRIPTION_LIMIT = 1000;

interface Props {
  /** Existing product row to edit, or null to add a new one. */
  product: any | null;
  onClose: () => void;
  onSaved: () => void;
}

type GalleryRow = { id: string; image_url: string; display_order: number };
type PendingImage = { id: string; blob: Blob; preview: string };
type GalleryCrop =
  | { kind: "new"; file: File }
  | { kind: "edit"; file: File; image: GalleryRow };

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="py-5 first:pt-0 border-b border-gray-200 last:border-b-0">
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function ProductForm({ product, onClose, onSaved }: Props) {
  const toast = useToast();
  const isEdit = !!product;

  const [name, setName] = useState(product?.name ?? "");
  const [categoryId, setCategoryId] = useState(product?.category_id ?? "");
  const [price, setPrice] = useState(product ? String(product.price ?? "") : "");
  const [discount, setDiscount] = useState(String(product?.discount_percent ?? 0));
  const [stock, setStock] = useState(String(product?.stock ?? product?.stock_quantity ?? 0));
  const [description, setDescription] = useState(product?.description ?? "");
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const thumb = useImageDraft(product?.image);

  const [gallery, setGallery] = useState<GalleryRow[]>([]);
  const [pending, setPending] = useState<PendingImage[]>([]);
  const [galleryCrop, setGalleryCrop] = useState<GalleryCrop | null>(null);
  const [queue, setQueue] = useState<File[]>([]);
  const [busyImage, setBusyImage] = useState<string | null>(null);
  const [deleteImage, setDeleteImage] = useState<GalleryRow | null>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<GalleryRow | null>(null);

  useEffect(() => {
    getCategories().then(setCategories).catch((e) => setFormError(`Couldn’t load categories. ${errorMessage(e)}`));
    if (product?.id) {
      getProductImages(product.id)
        .then((rows) => setGallery((rows || []) as GalleryRow[]))
        .catch((e) => toast.error(`Couldn’t load the gallery. ${errorMessage(e)}`));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  // Revoke object URLs of pending gallery previews on unmount.
  const pendingRef = useRef<PendingImage[]>([]);
  pendingRef.current = pending;
  useEffect(() => () => pendingRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  const dirty =
    name !== (product?.name ?? "") ||
    categoryId !== (product?.category_id ?? "") ||
    price !== (product ? String(product.price ?? "") : "") ||
    stock !== String(product?.stock ?? product?.stock_quantity ?? 0) ||
    discount !== String(product?.discount_percent ?? 0) ||
    description !== (product?.description ?? "") ||
    thumb.dirty ||
    pending.length > 0;

  const [confirmClose, setConfirmClose] = useState(false);
  function requestClose() {
    if (saving) return;
    dirty ? setConfirmClose(true) : onClose();
  }

  function validate() {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Enter a product name.";
    const p = Number(price);
    if (price === "" || !Number.isFinite(p) || p <= 0) next.price = "Enter a price greater than 0.";
    const s = Number(stock);
    if (stock === "" || !Number.isInteger(s) || s < 0) next.stock = "Enter a whole number, 0 or more.";
    if (!categoryId) next.category = "Choose a category.";
    const d = Number(discount || 0);
    if (!Number.isFinite(d) || d < 0 || d > 100) next.discount = "Enter a discount from 0 to 100.";
    if (description.length > DESCRIPTION_LIMIT) next.description = `Keep the description under ${DESCRIPTION_LIMIT} characters.`;
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  /* ---------------- gallery handlers ---------------- */

  function onAddFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    if (!files.length) return;
    setGalleryCrop({ kind: "new", file: files[0] });
    setQueue(files.slice(1));
  }
  function onReplaceFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    const target = replaceTarget.current;
    if (!file || !target || !file.type.startsWith("image/")) return;
    setGalleryCrop({ kind: "edit", file, image: target });
  }
  async function editExisting(img: GalleryRow) {
    setBusyImage(img.id);
    try {
      setGalleryCrop({ kind: "edit", file: await fetchImageAsFile(img.image_url), image: img });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyImage(null);
    }
  }

  async function onGalleryCropSaved(blob: Blob) {
    const crop = galleryCrop;
    setGalleryCrop(null);
    if (!crop) return;

    if (crop.kind === "new") {
      setPending((p) => [...p, { id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, blob, preview: URL.createObjectURL(blob) }]);
      const [next, ...rest] = queue;
      setQueue(rest);
      if (next) setGalleryCrop({ kind: "new", file: next });
      return;
    }

    setBusyImage(crop.image.id);
    try {
      const url = await uploadProductImage(blob);
      await updateGalleryImage(crop.image.id, url, crop.image.image_url);
      setGallery((g) => g.map((x) => (x.id === crop.image.id ? { ...x, image_url: url } : x)));
      toast.success("Gallery image updated.");
    } catch (e) {
      toast.error(`Couldn’t update the image. ${errorMessage(e)}`);
    } finally {
      setBusyImage(null);
    }
  }

  async function confirmDeleteImage() {
    const img = deleteImage;
    setDeleteImage(null);
    if (!img) return;
    setBusyImage(img.id);
    try {
      await deleteProductImage(img.id, img.image_url);
      setGallery((g) => g.filter((x) => x.id !== img.id));
      toast.success("Gallery image deleted.");
    } catch (e) {
      toast.error(`Couldn’t delete the image. ${errorMessage(e)}`);
    } finally {
      setBusyImage(null);
    }
  }

  async function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= gallery.length) return;
    const list = [...gallery];
    [list[index], list[j]] = [list[j], list[index]];
    const prev = gallery;
    setGallery(list);
    try {
      await reorderGalleryImages([
        { id: list[index].id, display_order: index },
        { id: list[j].id, display_order: j },
      ]);
    } catch (e) {
      setGallery(prev);
      toast.error(`Couldn’t save the new order. ${errorMessage(e)}`);
    }
  }

  /* ---------------- save ---------------- */

  async function handleSave() {
    setFormError(null);
    if (!validate()) return;
    setSaving(true);

    let committed: Awaited<ReturnType<typeof thumb.commit>> | null = null;
    try {
      committed = await thumb.commit(uploadProductImage);

      const payload = {
        name: name.trim(),
        slug: isEdit ? product.slug || toSlug(name) : await uniqueProductSlug(toSlug(name)),
        description,
        price: Number(price),
        discount_percent: Number(discount || 0),
        stock: Number(stock),
        category_id: categoryId,
        image: committed.url,
      };

      let productId: string = product?.id;
      try {
        if (isEdit) {
          await updateProduct(product.id, payload, { writeLegacyStock: "stock" in product });
        } else {
          const created = await addProduct(payload);
          productId = created?.[0]?.id;
        }
      } catch (e) {
        await committed.abandonUpload(); // don't leave an orphan file behind
        throw e;
      }

      await committed.finish(); // old thumbnail is removed only now

      let galleryFailed = false;
      if (pending.length && productId) {
        try {
          await uploadGalleryImages(productId, pending.map((p) => p.blob));
        } catch (e) {
          galleryFailed = true;
          toast.error(`The product was saved, but some gallery images failed to upload. ${errorMessage(e)}`);
        }
      }

      if (!galleryFailed) toast.success(isEdit ? "Product updated." : "Product added.");
      onSaved();
    } catch (e) {
      setFormError(`Couldn’t save the product. ${errorMessage(e)}`);
    } finally {
      setSaving(false);
    }
  }

  const discountNum = Number(discount) || 0;
  const priceNum = Number(price) || 0;

  return (
    <>
      <Modal
        open
        persistent
        size="lg"
        title={isEdit ? "Edit product" : "Add product"}
        subtitle={isEdit && product.slug ? `Storefront URL: /product/${product.slug}` : undefined}
        onClose={requestClose}
        footer={
          <>
            <Button variant="secondary" onClick={requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button variant="success" onClick={handleSave} loading={saving}>
              {isEdit ? "Save changes" : "Add product"}
            </Button>
          </>
        }
      >
        {formError && (
          <div className="mb-4">
            <InlineMessage tone="error">{formError}</InlineMessage>
          </div>
        )}

        <Section title="Basic information">
          <Field label="Product name" htmlFor="pf-name" required error={errors.name}>
            <TextInput id="pf-name" value={name} invalid={!!errors.name} onChange={(e) => setName(e.target.value)} />
          </Field>
        </Section>

        <Section title="Pricing">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Price (₹)" htmlFor="pf-price" required error={errors.price}>
              <TextInput id="pf-price" type="number" min="0" step="0.01" inputMode="decimal" value={price} invalid={!!errors.price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
            <Field
              label="Discount (%)"
              htmlFor="pf-discount"
              error={errors.discount}
              hint={discountNum > 0 && priceNum > 0 ? `Customers pay about ₹${Math.round(priceNum * (1 - discountNum / 100)).toLocaleString("en-IN")} (rounded).` : undefined}
            >
              <TextInput id="pf-discount" type="number" min="0" max="100" step="1" inputMode="numeric" value={discount} invalid={!!errors.discount} onChange={(e) => setDiscount(e.target.value)} />
            </Field>
          </div>
        </Section>

        <Section title="Category">
          <Field label="Category" htmlFor="pf-category" required error={errors.category}>
            <Select id="pf-category" value={categoryId} invalid={!!errors.category} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Select a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        </Section>

        <Section title="Inventory">
          <Field label="Units in stock" htmlFor="pf-stock" required error={errors.stock} className="max-w-xs">
            <TextInput id="pf-stock" type="number" min="0" step="1" inputMode="numeric" value={stock} invalid={!!errors.stock} onChange={(e) => setStock(e.target.value)} />
          </Field>
        </Section>

        <Section title="Product images" hint="Square (1:1) images look best in the store. You choose the crop before anything is saved.">
          <ImageField
            label="Main image"
            value={thumb.preview}
            onPick={thumb.pick}
            onRemove={thumb.remove}
            aspect={1}
            maxSize={1000}
            pending={thumb.dirty}
            disabled={saving}
            deleteMessage="The main image will be removed when you save this product."
          />

          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">Gallery</span>
              <Button variant="primary" size="sm" icon={Plus} onClick={() => addInput.current?.click()} disabled={saving}>
                Add images
              </Button>
              <input ref={addInput} type="file" accept="image/*" multiple hidden onChange={onAddFiles} />
              <input ref={replaceInput} type="file" accept="image/*" hidden onChange={onReplaceFile} />
            </div>

            {gallery.length === 0 && pending.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-gray-500 rounded-lg border border-dashed border-gray-300 p-4">
                <ImageIcon size={18} /> No gallery images yet.
              </div>
            ) : (
              <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {gallery.map((img, i) => (
                  <li key={img.id} className="rounded-lg border border-gray-200 p-2">
                    <div className="aspect-square rounded-md overflow-hidden bg-gray-50">
                      <img src={img.image_url} alt={`Gallery image ${i + 1}`} className="h-full w-full object-cover" />
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex">
                        <button type="button" aria-label="Move earlier" title="Move earlier" disabled={i === 0 || busyImage === img.id} onClick={() => move(i, -1)} className="p-1.5 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-30"><ArrowUp size={15} /></button>
                        <button type="button" aria-label="Move later" title="Move later" disabled={i === gallery.length - 1 || busyImage === img.id} onClick={() => move(i, 1)} className="p-1.5 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-30"><ArrowDown size={15} /></button>
                      </div>
                      <div className="flex">
                        <button type="button" aria-label="Edit image" title="Edit (crop)" disabled={busyImage === img.id} onClick={() => editExisting(img)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded disabled:opacity-40"><Pencil size={15} /></button>
                        <button type="button" aria-label="Replace image" title="Replace with a new file" disabled={busyImage === img.id} onClick={() => { replaceTarget.current = img; replaceInput.current?.click(); }} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded disabled:opacity-40"><Plus size={15} /></button>
                        <button type="button" aria-label="Delete image" title="Delete" disabled={busyImage === img.id} onClick={() => setDeleteImage(img)} className="p-1.5 text-red-600 hover:bg-red-50 rounded disabled:opacity-40"><Trash2 size={15} /></button>
                      </div>
                    </div>
                  </li>
                ))}
                {pending.map((p) => (
                  <li key={p.id} className="rounded-lg border border-amber-300 bg-amber-50/40 p-2">
                    <div className="aspect-square rounded-md overflow-hidden bg-gray-50">
                      <img src={p.preview} alt="New gallery image (not saved yet)" className="h-full w-full object-cover" />
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-xs text-amber-700">Saved with product</span>
                      <button
                        type="button"
                        aria-label="Remove new image"
                        title="Remove"
                        onClick={() => {
                          URL.revokeObjectURL(p.preview);
                          setPending((x) => x.filter((i) => i.id !== p.id));
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {gallery.length > 0 && (
              <p className="text-xs text-gray-500 mt-2">Editing, replacing, deleting or reordering an existing gallery image takes effect immediately.</p>
            )}
          </div>
        </Section>

        <Section title="Description">
          <Field label="Description" htmlFor="pf-desc" error={errors.description} hint={`${description.length} / ${DESCRIPTION_LIMIT}`}>
            <TextArea id="pf-desc" rows={5} value={description} invalid={!!errors.description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </Section>
      </Modal>

      {galleryCrop && (
        <ImageCropper
          file={galleryCrop.file}
          title={galleryCrop.kind === "new" ? "Crop gallery image" : "Edit gallery image"}
          aspectRatio={1}
          maxSize={1000}
          onCancel={() => {
            setGalleryCrop(null);
            setQueue([]);
          }}
          onSave={onGalleryCropSaved}
        />
      )}

      <ConfirmDialog
        open={!!deleteImage}
        title="Delete this gallery image?"
        message="It is removed from the product and from storage immediately. This cannot be undone."
        confirmLabel="Delete image"
        onCancel={() => setDeleteImage(null)}
        onConfirm={confirmDeleteImage}
      />
      <ConfirmDialog
        open={confirmClose}
        title="Discard your changes?"
        message="You have unsaved changes to this product. They will be lost."
        confirmLabel="Discard changes"
        onCancel={() => setConfirmClose(false)}
        onConfirm={onClose}
      />
    </>
  );
}
