import { supabaseAdmin as supabase } from "./supabaseAdmin";
import { fetchAllRows } from "./adminData";

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  created_at?: string;
}

export async function getCategories(): Promise<CategoryRow[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("name");

  if (error) throw error;

  return (data || []) as CategoryRow[];
}

/** How many products sit in each category (category_id -> count). */
export async function getCategoryProductCounts(): Promise<Record<string, number>> {
  const rows = await fetchAllRows<{ category_id: string | null }>((from, to) =>
    supabase.from("products").select("category_id").range(from, to)
  );
  const counts: Record<string, number> = {};
  rows.forEach((r) => {
    if (r.category_id) counts[r.category_id] = (counts[r.category_id] || 0) + 1;
  });
  return counts;
}

export async function addCategory(category: {
  name: string;
  slug: string;
  description: string;
  image_url: string;
}) {
  const { data, error } = await supabase
    .from("categories")
    .insert([
      {
        name: category.name,
        slug: category.slug,
        description: category.description,
        image_url: category.image_url,
      },
    ])
    .select();

  if (error) throw error;

  return data;
}

export async function updateCategory(
  id: string,
  category: { name: string; slug: string; description: string; image_url: string }
) {
  const { data, error } = await supabase
    .from("categories")
    .update({
      name: category.name,
      slug: category.slug,
      description: category.description,
      image_url: category.image_url,
    })
    .eq("id", id)
    .select();

  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("The category was not updated (no matching row, or not permitted).");
  }

  return data;
}

export async function deleteCategory(id: string) {
  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .select();

  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("The category was not deleted (no matching row, or not permitted).");
  }

  return data;
}
