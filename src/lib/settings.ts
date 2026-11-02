import { supabase } from "./supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

// Shared between public pages (Footer, Terms/Privacy/etc - read-only) and
// the Admin Panel (read + write + admin password change). Same reasoning
// as reviews.ts: every function takes an optional `client`, defaulting to
// the customer client for public reads, with admin/pages/SettingsPage.tsx
// passing `supabaseAdmin` explicitly for every admin call.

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
  // Always a new file name so the QR currently shown to customers is never
  // overwritten until the settings row points at the new one.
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

// Changes the password of whichever account is currently signed in on the
// client passed in. Always called from the Admin Panel with supabaseAdmin,
// so this only ever updates the ADMIN's own auth user - never a customer's.
export async function changeAdminPassword(newPassword: string, client: SupabaseClient = supabase) {
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

// Low-stock threshold used across the admin (dashboard + products list).
// Falls back to 5 when the setting is empty or unreadable.
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export function readLowStockThreshold(settings: { low_stock_threshold?: unknown } | null | undefined): number {
  const n = Number(settings?.low_stock_threshold);
  return Number.isFinite(n) && n >= 0 && settings?.low_stock_threshold !== null && settings?.low_stock_threshold !== ""
    ? n
    : DEFAULT_LOW_STOCK_THRESHOLD;
}
