import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';

// Shared by the storefront (reads, default customer client) and the admin panel.
// The admin panel MUST pass `supabaseAdmin` as the last argument for every call:
// writes are protected by is_admin() RLS and the customer client has no admin
// session. Omitting the argument keeps the storefront behaviour unchanged.

export interface HomepageSection {
  id: string;
  section_key: string;
  title: string | null;
  subtitle: string | null;
  is_enabled: boolean;
  display_order: number;
  background_theme: string;
  alignment: string;
  content: Record<string, any>;
}

export interface HomepageFeature {
  id: string;
  title: string;
  description: string | null;
  icon: string;
  display_order: number;
  is_enabled: boolean;
}

export interface HomepageCategoryPick {
  id: string;
  category_id: string;
  display_order: number;
  is_enabled: boolean;
  image_override_url: string | null;
}

export interface HomepageProductPick {
  id: string;
  product_id: string;
  section_key: 'featured_products' | 'best_sellers';
  display_order: number;
  is_enabled: boolean;
}

export async function getHomepageSections(
  client: SupabaseClient = supabase
): Promise<HomepageSection[]> {
  const { data, error } = await client
    .from('homepage_sections')
    .select('*')
    .order('display_order');

  if (error) throw error;
  return data || [];
}

export async function updateHomepageSection(
  section_key: string,
  patch: Partial<Omit<HomepageSection, 'id' | 'section_key'>>,
  client: SupabaseClient = supabase
) {
  const { error } = await client
    .from('homepage_sections')
    .update({
      ...patch,
      updated_at: new Date().toISOString(),
    })
    .eq('section_key', section_key);

  if (error) throw error;
}

export async function reorderSections(
  order: { section_key: string; display_order: number }[],
  client: SupabaseClient = supabase
) {
  for (const { section_key, display_order } of order) {
    const { error } = await client
      .from('homepage_sections')
      .update({ display_order })
      .eq('section_key', section_key);

    if (error) throw error;
  }
}

export async function getHomepageFeatures(
  client: SupabaseClient = supabase
): Promise<HomepageFeature[]> {
  const { data, error } = await client
    .from('homepage_features')
    .select('*')
    .order('display_order');

  if (error) throw error;
  return data || [];
}

export async function upsertHomepageFeature(
  feature: Partial<HomepageFeature> & { id?: string },
  client: SupabaseClient = supabase
) {
  const { error } = await client
    .from('homepage_features')
    .upsert(feature);

  if (error) throw error;
}

export async function deleteHomepageFeature(
  id: string,
  client: SupabaseClient = supabase
) {
  const { error } = await client
    .from('homepage_features')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

export async function getHomepageCategoryPicks(
  client: SupabaseClient = supabase
): Promise<HomepageCategoryPick[]> {
  const { data, error } = await client
    .from('homepage_categories')
    .select('*')
    .order('display_order');

  if (error) throw error;
  return data || [];
}

export async function setHomepageCategoryPicks(
  picks: Partial<HomepageCategoryPick>[],
  client: SupabaseClient = supabase
) {
  const { error } = await client
    .from('homepage_categories')
    .upsert(picks, { onConflict: 'category_id' });

  if (error) throw error;
}

export async function removeHomepageCategoryPick(
  category_id: string,
  client: SupabaseClient = supabase
) {
  const { error } = await client
    .from('homepage_categories')
    .delete()
    .eq('category_id', category_id);

  if (error) throw error;
}

export async function getHomepageProductPicks(
  section_key: 'featured_products' | 'best_sellers',
  client: SupabaseClient = supabase
): Promise<HomepageProductPick[]> {
  const { data, error } = await client
    .from('homepage_products')
    .select('*')
    .eq('section_key', section_key)
    .order('display_order');

  if (error) throw error;
  return data || [];
}

export async function setHomepageProductPicks(
  picks: Partial<HomepageProductPick>[],
  client: SupabaseClient = supabase
) {
  const { error } = await client
    .from('homepage_products')
    .upsert(picks, {
      onConflict: 'product_id,section_key',
    });

  if (error) throw error;
}

export async function removeHomepageProductPick(
  product_id: string,
  section_key: string,
  client: SupabaseClient = supabase
) {
  const { error } = await client
    .from('homepage_products')
    .delete()
    .eq('product_id', product_id)
    .eq('section_key', section_key);

  if (error) throw error;
}

export async function uploadHomepageImage(
  file: File | Blob,
  prefix: string,
  client: SupabaseClient = supabase
): Promise<string> {
  const type = file.type || 'image/jpeg';
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  // Always a brand-new file name: never overwrite an object a live page may use.
  const path = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await client.storage
    .from('homepage-images')
    .upload(path, file, { contentType: type, cacheControl: '3600' });

  if (error) throw error;

  const { data } = client.storage
    .from('homepage-images')
    .getPublicUrl(path);

  return data.publicUrl;
}

export const THEME_CLASSES: Record<string, string> = {
  white: 'bg-white',
  light_gray: 'bg-gray-50',
  dark: 'bg-gray-900 text-white',
  primary: 'bg-primary-600 text-white',
};

export const ALIGN_CLASSES: Record<string, string> = {
  left: 'text-left',
  center: 'text-center',
};