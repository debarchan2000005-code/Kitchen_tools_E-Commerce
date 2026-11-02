import { supabaseAdmin as supabase } from "./supabaseAdmin";
import { fetchAllRows } from "./adminData";
import { getOrders, type OrderRow } from "./orders";
import { normalizeOrderStatus } from "./orderStatus";

/**
 * CUSTOMERS vs USERS
 *  - Customers  = people who shop: registered customer accounts (role !== "admin")
 *                 plus guests who placed an order without an account.
 *  - Users      = system accounts that can sign in to this admin panel
 *                 (role === "admin"). Read-only: roles are not editable here
 *                 because no role-management logic exists in the project and
 *                 changing roles is a privilege-escalation risk.
 *
 * Both come from the same `customers` table, split by its `role` column, so
 * nothing is duplicated and nothing is stored twice.
 */

export interface AccountRow {
  id: string;
  auth_id: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  created_at?: string | null;
}

export interface CustomerRecord {
  key: string;
  kind: "account" | "guest";
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  /** All orders placed (including cancelled). */
  orderCount: number;
  /** Sum of order totals, excluding cancelled orders. */
  totalSpent: number;
  lastOrder: string | null;
  joined: string | null;
  orders: OrderRow[];
}

const ACCOUNT_COLUMNS = "id, auth_id, full_name, email, phone, role, created_at";

export function buildCustomers(
  accounts: AccountRow[],
  orders: OrderRow[]
): CustomerRecord[] {
  const customerAccounts = accounts.filter((a) => (a.role ?? "customer") !== "admin");
  const adminAuthIds = new Set(
    accounts.filter((a) => a.role === "admin").map((a) => a.auth_id)
  );

  const byAuthId = new Map<string, AccountRow>();
  const byEmail = new Map<string, AccountRow>();
  customerAccounts.forEach((a) => {
    if (a.auth_id) byAuthId.set(a.auth_id, a);
    if (a.email) byEmail.set(a.email.trim().toLowerCase(), a);
  });

  const map = new Map<string, CustomerRecord>();

  customerAccounts.forEach((a) => {
    const key = `account:${a.auth_id ?? a.id}`;
    map.set(key, {
      key,
      kind: "account",
      name: a.full_name ?? "",
      email: a.email ?? "",
      phone: a.phone ?? "",
      address: "",
      city: "",
      state: "",
      pincode: "",
      orderCount: 0,
      totalSpent: 0,
      lastOrder: null,
      joined: a.created_at ?? null,
      orders: [],
    });
  });

  // Newest first so the first order seen for a customer is their latest one.
  const sorted = [...orders].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  sorted.forEach((order) => {
    if (order.user_id && adminAuthIds.has(order.user_id)) return; // admin's own test orders

    const email = (order.customer_email ?? "").trim().toLowerCase();
    const account =
      (order.user_id ? byAuthId.get(order.user_id) : undefined) ??
      (email ? byEmail.get(email) : undefined);

    const key = account
      ? `account:${account.auth_id ?? account.id}`
      : `guest:${email || (order.customer_phone ?? "").trim() || order.id}`;

    let rec = map.get(key);
    if (!rec) {
      rec = {
        key,
        kind: "guest",
        name: order.customer_name ?? "",
        email: order.customer_email ?? "",
        phone: order.customer_phone ?? "",
        address: "",
        city: "",
        state: "",
        pincode: "",
        orderCount: 0,
        totalSpent: 0,
        lastOrder: null,
        joined: null,
        orders: [],
      };
      map.set(key, rec);
    }

    rec.orders.push(order);
    rec.orderCount += 1;
    if (normalizeOrderStatus(order.status) !== "cancelled") {
      rec.totalSpent += Number(order.total) || 0;
    }
    if (!rec.lastOrder) {
      rec.lastOrder = order.created_at;
      rec.address = order.shipping_address ?? "";
      rec.city = order.shipping_city ?? "";
      rec.state = order.shipping_state ?? "";
      rec.pincode = order.shipping_pincode ?? "";
      if (!rec.phone) rec.phone = order.customer_phone ?? "";
    }
  });

  return [...map.values()].sort((a, b) => {
    const at = a.lastOrder ?? a.joined ?? "";
    const bt = b.lastOrder ?? b.joined ?? "";
    return bt.localeCompare(at);
  });
}

export async function getCustomers(): Promise<CustomerRecord[]> {
  const [accounts, orders] = await Promise.all([
    fetchAllRows<AccountRow>((from, to) =>
      supabase.from("customers").select(ACCOUNT_COLUMNS).range(from, to)
    ),
    getOrders(),
  ]);
  return buildCustomers(accounts, orders);
}

/** System users: accounts allowed into the admin panel. */
export async function getUsers(): Promise<AccountRow[]> {
  const { data, error } = await supabase
    .from("customers")
    .select(ACCOUNT_COLUMNS)
    .eq("role", "admin")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data || []) as AccountRow[];
}
