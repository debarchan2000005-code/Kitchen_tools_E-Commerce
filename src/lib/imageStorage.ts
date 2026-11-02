import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "./supabaseAdmin";

/**
 * Shared Supabase Storage helpers for every admin image upload.
 *
 * Design rules (they exist so an admin can never end up with a broken image):
 *  - Uploading never touches an existing object. Every upload gets a brand-new,
 *    unique file name.
 *  - Deleting the OLD object is a separate, best-effort step that callers run
 *    only AFTER the database row pointing at the new image has been saved.
 *  - Only objects inside this project's own storage are ever deleted. External
 *    URLs (e.g. stock photos) are ignored.
 */

// Buckets the admin panel is allowed to delete from.
const MANAGED_BUCKETS = new Set([
  "product-images",
  "homepage-images",
  "about-images",
  "hero-images",
  "store-assets",
]);

const MARKER = "/storage/v1/object/public/";

export function parsePublicUrl(
  url?: string | null
): { bucket: string; path: string } | null {
  if (!url) return null;
  const idx = url.indexOf(MARKER);
  if (idx === -1) return null;
  const rest = url.slice(idx + MARKER.length).split("?")[0];
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;
  try {
    return {
      bucket: rest.slice(0, slash),
      path: decodeURIComponent(rest.slice(slash + 1)),
    };
  } catch {
    return null;
  }
}

function extensionFor(type: string): string {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/gif") return "gif";
  return "jpg";
}

/** Upload an (already cropped) image blob and return its public URL. */
export async function uploadImage(
  bucket: string,
  blob: Blob,
  prefix: string,
  client: SupabaseClient = supabaseAdmin
): Promise<string> {
  const type = blob.type || "image/jpeg";
  const name = `${prefix}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${extensionFor(type)}`;

  const { error } = await client.storage
    .from(bucket)
    .upload(name, blob, { contentType: type, cacheControl: "3600" });

  if (error) throw error;

  return client.storage.from(bucket).getPublicUrl(name).data.publicUrl;
}

/**
 * Best-effort removal of the storage object behind a public URL.
 * Never throws; returns true only when an object was actually removed.
 */
export async function removeImageByUrl(
  url?: string | null,
  client: SupabaseClient = supabaseAdmin
): Promise<boolean> {
  const parsed = parsePublicUrl(url);
  if (!parsed || !MANAGED_BUCKETS.has(parsed.bucket)) return false;
  try {
    const { error } = await client.storage
      .from(parsed.bucket)
      .remove([parsed.path]);
    return !error;
  } catch {
    return false;
  }
}

/** Remove several old objects once a save has succeeded. */
export async function removeImagesByUrl(
  urls: (string | null | undefined)[],
  keep?: string | null,
  client: SupabaseClient = supabaseAdmin
): Promise<void> {
  const unique = Array.from(new Set(urls.filter(Boolean) as string[]));
  await Promise.all(
    unique.filter((u) => u !== keep).map((u) => removeImageByUrl(u, client))
  );
}

/**
 * Fetch an existing image as a File so it can be re-opened in the cropper
 * ("Edit image"). Requires the storage host to allow CORS reads, which public
 * Supabase buckets do. Throws a readable error otherwise.
 */
export async function fetchImageAsFile(url: string): Promise<File> {
  let res: Response;
  try {
    res = await fetch(url, { mode: "cors", cache: "no-store" });
  } catch {
    throw new Error(
      "This image can't be loaded for editing (the host blocks it). Upload a new image instead."
    );
  }
  if (!res.ok) throw new Error("The current image could not be downloaded.");
  const blob = await res.blob();
  if (!blob.type.startsWith("image/")) {
    throw new Error("The current file is not an image.");
  }
  return new File([blob], `current.${extensionFor(blob.type)}`, {
    type: blob.type,
  });
}
