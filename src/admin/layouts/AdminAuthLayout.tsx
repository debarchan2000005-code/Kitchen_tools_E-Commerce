import { Outlet } from "react-router-dom";
import { AdminAuthProvider } from "../../contexts/AdminAuthContext";
export function AdminAuthLayout() {
  return (
    <AdminAuthProvider>
      <Outlet />
    </AdminAuthProvider>
  );
}
