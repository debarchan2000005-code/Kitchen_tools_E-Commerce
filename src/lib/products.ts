import { supabaseAdmin as supabase } from "./supabaseAdmin";
import { removeImagesByUrl, uploadImage } from "./imageStorage";

export const PRODUCT_IMAGE_BUCKET = "product-images";

export interface ProductPayload {
  name: string;
  slug: string;
  description: string;
  price: number;
  discount_percent: number;
  stock: number;
  category_id: string;
  image: string;
}

// Add Product
export async function addProduct(product: ProductPayload) {
  const { data, error } = await supabase
    .from("products")
    .insert([
      {
        name: product.name,
        slug: product.slug,
        description: product.description,
        price: product.price,
        discount_percent: product.discount_percent,
        stock_quantity: product.stock,
        category_id: product.category_id,
        image: product.image,
      },
    ])
    .select();

  if (error) throw error;
  return data;
}

/**
 * Update Product.
 * `writeLegacyStock`: the original code wrote BOTH `stock` and `stock_quantity`.
 * The `stock` column is not part of the documented schema, so it is only
 * written when the product row we loaded actually has that column.
 */
export async function updateProduct(
  id: string,
  product: ProductPayload,
  opts: { writeLegacyStock?: boolean } = {}
) {
  const payload: Record<string, unknown> = {
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: product.price,
    discount_percent: product.discount_percent,
    stock_quantity: product.stock,
    category_id: product.category_id,
    image: product.image,
  };
  if (opts.writeLegacyStock) payload.stock = product.stock;

  const { data, error } = await supabase
    .from("products")
    .update(payload)
    .eq("id", id)
    .select();

  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("The product was not updated (no matching row, or not permitted).");
  }
  return data;
}

/** Make a slug unique among existing products (only used for NEW products). */
export async function uniqueProductSlug(base: string): Promise<string> {
  const root = base || "product";
  const { data } = await supabase
    .from("products")
    .select("slug")
    .like("slug", `${root}%`);

  const taken = new Set((data || []).map((r: { slug: string }) => r.slug));
  if (!taken.has(root)) return root;
  let n = 2;
  while (taken.has(`${root}-${n}`)) n++;
  return `${root}-${n}`;
}

/** Delete a product, then clean up its images in Storage (best effort). */
export async function deleteProduct(id: string) {
  const [{ data: row }, { data: gallery }] = await Promise.all([
    supabase.from("products").select("image").eq("id", id).maybeSingle(),
    supabase.from("product_images").select("image_url").eq("product_id", id),
  ]);

  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .select();

  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("The product was not deleted (no matching row, or not permitted).");
  }

  await removeImagesByUrl([
    row?.image,
    ...((gallery || []) as { image_url: string }[]).map((g) => g.image_url),
  ]);

  return data;
}

// Upload Product Image (thumbnail or gallery) - accepts a cropped Blob
export async function uploadProductImage(file: File | Blob) {
  return uploadImage(PRODUCT_IMAGE_BUCKET, file, "product");
}

// Upload Gallery Images (each entry already-cropped Blob or File)
export async function uploadGalleryImages(
  productId: string,
  files: (File | Blob)[]
) {
  const { data: existing } = await supabase
    .from("product_images")
    .select("display_order")
    .eq("product_id", productId)
    .order("display_order", { ascending: false })
    .limit(1);

  let nextOrder = existing && existing.length ? existing[0].display_order + 1 : 0;

  for (let i = 0; i < files.length; i++) {
    const url = await uploadProductImage(files[i]);

    const { error: insertError } = await supabase.from("product_images").insert({
      product_id: productId,
      image_url: url,
      is_primary: false,
      display_order: nextOrder,
    });

    if (insertError) throw insertError;
    nextOrder++;
  }
}

// Get Product Images
export async function getProductImages(productId: string) {
  const { data, error } = await supabase
    .from("product_images")
    .select("*")
    .eq("product_id", productId)
    .order("display_order");

  if (error) throw error;

  return data;
}

// Update Gallery Image (replace URL for one specific row only)
export async function updateGalleryImage(
  imageId: string,
  imageUrl: string,
  oldImageUrl?: string
) {
  const { data, error } = await supabase
    .from("product_images")
    .update({ image_url: imageUrl })
    .eq("id", imageId)
    .select();

  if (error) throw error;

  // Old file is removed only AFTER the row points at the new one.
  if (oldImageUrl && oldImageUrl !== imageUrl) {
    await removeImagesByUrl([oldImageUrl], imageUrl);
  }

  return data;
}

// Delete Gallery Image (deletes exactly one row + its storage object)
export async function deleteProductImage(imageId: string, imageUrl?: string) {
  const { error } = await supabase.from("product_images").delete().eq("id", imageId);

  if (error) throw error;

  if (imageUrl) await removeImagesByUrl([imageUrl]);
}

// Persist a new gallery order. Only touches display_order, never image identity.
export async function reorderGalleryImages(
  ordered: { id: string; display_order: number }[]
) {
  for (const item of ordered) {
    const { error } = await supabase
      .from("product_images")
      .update({ display_order: item.display_order })
      .eq("id", item.id);
    if (error) throw error;
  }
}
