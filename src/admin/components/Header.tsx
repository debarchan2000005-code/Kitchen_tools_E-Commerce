import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Menu } from "lucide-react";
import { useAdminAuth } from "../../contexts/AdminAuthContext";
import { Button, ConfirmDialog, IconButton } from "../ui";

interface HeaderProps {
  onToggleSidebar: () => void;
}

export function Header({ onToggleSidebar }: HeaderProps) {
  const { user, signOut } = useAdminAuth();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    setBusy(true);
    await signOut();
    navigate("/admin/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 lg:px-8 gap-3">
      <IconButton icon={Menu} label="Toggle navigation" onClick={onToggleSidebar} />
      <div className="flex items-center gap-3 min-w-0">
        <span className="hidden sm:block text-sm text-gray-600 truncate max-w-[240px]" title={user?.email ?? ""}>
          {user?.email}
        </span>
        <Button variant="secondary" size="sm" icon={LogOut} onClick={() => setConfirm(true)}>
          Sign out
        </Button>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Sign out?"
        message="You will need to sign in again to manage the store."
        confirmLabel="Sign out"
        tone="primary"
        loading={busy}
        onCancel={() => setConfirm(false)}
        onConfirm={handleSignOut}
      />
    </header>
  );
}
