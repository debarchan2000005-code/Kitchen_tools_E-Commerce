// Small data helpers shared by admin screens.

/**
 * Supabase returns at most 1,000 rows per request by default. Any admin screen
 * that totals or lists "everything" must page through the results, otherwise
 * stats silently stop being correct once a store passes 1,000 rows.
 */
export async function fetchAllRows<T>(
  build: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  pageSize = 1000,
  maxRows = 50000
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < maxRows; from += pageSize) {
    const { data, error } = await build(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < pageSize) break;
  }
  return out;
}

/** Turn anything thrown into a short, human-readable message. */
export function errorMessage(err: unknown, fallback = "Something went wrong."): string {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  const e = err as { message?: string; details?: string; hint?: string; code?: string };
  const raw = e.message || e.details || e.hint || "";
  if (e.code === "23505" || /duplicate key/i.test(raw)) {
    return "A record with the same name or slug already exists.";
  }
  if (e.code === "23503" || /foreign key/i.test(raw)) {
    return "This record is still used by other data, so it can't be changed or deleted yet.";
  }
  if (e.code === "42501" || /row-level security|permission denied/i.test(raw)) {
    return "The database refused this action (permissions). Make sure you are signed in as an admin.";
  }
  return raw || fallback;
}

export function formatINR(value: number | string | null | undefined): string {
  const n = Number(value);
  return `₹${(Number.isFinite(n) ? n : 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(value?: string | null, withTime = false): string {
  if (!value) return "—";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

/** URL-safe slug. */
export function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
