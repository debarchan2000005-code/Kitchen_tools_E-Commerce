import { useCallback, useEffect, useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAdminAuth } from "../../contexts/AdminAuthContext";
import { getUsers, type AccountRow } from "../../lib/customers";
import { errorMessage, formatDate } from "../../lib/adminData";
import { Badge, Card, EmptyState, ErrorState, InlineMessage, PageHeader, SearchInput, SkeletonRows, Td, Th } from "../ui";

export function UsersPage() {
  const { user: me } = useAdminAuth();
  const [users, setUsers] = useState<AccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await getUsers());
    } catch (e) {
      setError(errorMessage(e, "Failed to load users."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => !q || (u.full_name ?? "").toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q));
  }, [users, search]);

  return (
    <div className="space-y-4">
      <PageHeader title="Users" description="Accounts that can sign in to this admin panel. Shoppers are managed under Customers." />
      <InlineMessage tone="info">
        Roles are read-only here. To add or remove an administrator, change the account’s role directly in your Supabase
        database. Doing it in the browser would let a single compromised session grant itself more access.
      </InlineMessage>
      <Card padded={false}>
        <div className="p-4 border-b border-gray-200"><SearchInput value={search} onChange={setSearch} placeholder="Search name or email" className="max-w-md" /></div>
        {loading ? <SkeletonRows rows={3} /> : error ? <ErrorState message={error} onRetry={load} /> : filtered.length === 0 ? (
          <EmptyState icon={ShieldCheck} title={users.length === 0 ? "No admin accounts found" : "No users match"} message={users.length === 0 ? "No account has the admin role." : "Try a different search."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><Th>Name</Th><Th>Email</Th><Th>Role</Th><Th>Created</Th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <Td className="font-medium text-gray-900">{u.full_name || "—"}{me?.id && u.auth_id === me.id && <span className="ml-2 text-xs text-gray-500">(you)</span>}</Td>
                    <Td>{u.email || "—"}</Td>
                    <Td><Badge tone="blue">Administrator</Badge></Td>
                    <Td className="whitespace-nowrap">{formatDate(u.created_at)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
