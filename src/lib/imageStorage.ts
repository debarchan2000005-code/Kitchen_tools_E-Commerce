import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "./supabaseAdmin";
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
