import { supabase } from "./supabase";
import type { SupabaseClient } from "@supabase/supabase-js";


export async function getSettings(client: SupabaseClient = supabase) {
  const { data, error } = await client
    .from("settings")
    .select("*")
    .single();

  if (error) throw error;

  return data;
}

export async function updateSettings(settings: any, client: SupabaseClient = supabase) {
  const { data, error } = await client
    .from("settings")
    .update(settings)
    .eq("id", settings.id)
    .select();

  if (error) throw error;

  return data;
}

export async function uploadPaymentQR(file: File | Blob, client: SupabaseClient = supabase) {
  const type = file.type || "image/png";
  const ext = type === "image/jpeg" ? "jpg" : type === "image/webp" ? "webp" : "png";
  const fileName = `payment-qr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

  const { error } = await client.storage
    .from("store-assets")
    .upload(fileName, file, { contentType: type, cacheControl: "3600" });

  if (error) throw error;

  return client.storage
    .from("store-assets")
    .getPublicUrl(fileName).data.publicUrl;
}

export async function changeAdminPassword(newPassword: string, client: SupabaseClient = supabase) {
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export function readLowStockThreshold(settings: { low_stock_threshold?: unknown } | null | undefined): number {
  const n = Number(settings?.low_stock_threshold);
  return Number.isFinite(n) && n >= 0 && settings?.low_stock_threshold !== null && settings?.low_stock_threshold !== ""
    ? n
    : DEFAULT_LOW_STOCK_THRESHOLD;
}
