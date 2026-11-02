import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  ChevronDown,
  FolderTree,
  Globe,
  LayoutDashboard,
  Package,
  ReceiptText,
  PanelTop,
  Settings,
  ShoppingCart,
  UserCheck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { cx } from "../ui";

interface NavItem {
  name: string;
  icon: LucideIcon;
  path: string;
  end?: boolean;
  /** Extra paths that should also highlight this item. */
  alsoActiveFor?: string[];
}

const MAIN: NavItem[] = [
  { name: "Dashboard", icon: LayoutDashboard, path: "/admin", end: true },
  { name: "Orders", icon: ShoppingCart, path: "/admin/orders" },
  // Reviews are product feedback, so they live inside Products (as a tab).
  { name: "Products", icon: Package, path: "/admin/products", alsoActiveFor: ["/admin/reviews"] },
  { name: "Categories", icon: FolderTree, path: "/admin/categories" },
  { name: "Customers", icon: Users, path: "/admin/customers" },
  { name: "Users", icon: UserCheck, path: "/admin/users" },
  { name: "Invoice management", icon: ReceiptText, path: "/admin/invoice-management" },
];

const WEBSITE_PAGES: { name: string; path: string }[] = [
  { name: "Homepage", path: "/admin/homepage" },
  { name: "About page", path: "/admin/about-page" },
  { name: "Contact page", path: "/admin/contact-page" },
  { name: "Navbar & Footer", path: "/admin/navbar-footer" },
];

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onNavigate: () => void;
}

export function Sidebar({ collapsed, mobileOpen, onNavigate }: SidebarProps) {
  const { pathname } = useLocation();
  const inWebsite = WEBSITE_PAGES.some((p) => pathname.startsWith(p.path));
  const [websiteOpen, setWebsiteOpen] = useState(inWebsite);
  useEffect(() => {
    if (inWebsite) setWebsiteOpen(true);
  }, [inWebsite]);

  // On desktop the sidebar can be icon-only; on mobile it is always full width.
  const labelClass = collapsed ? "lg:hidden" : "";

  const linkClass = (active: boolean) =>
    cx(
      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
      "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400",
      active ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"
    );

  function GroupLabel({ children }: { children: string }) {
    return <p className={cx("px-3 pt-5 pb-1.5 text-xs font-medium text-slate-500", labelClass)}>{children}</p>;
  }

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden" onClick={onNavigate} aria-hidden />}
      <aside
        aria-label="Admin navigation"
        className={cx(
          "bg-slate-900 text-white flex-shrink-0 flex flex-col",
          "fixed lg:sticky top-0 left-0 h-screen z-50 lg:z-auto transition-all duration-200",
          collapsed ? "lg:w-[72px]" : "lg:w-64",
          "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex items-center justify-between h-16 px-4 border-b border-slate-800 flex-shrink-0">
          <span className="font-semibold text-lg whitespace-nowrap overflow-hidden">
            {collapsed ? (
              <>
                <span className="hidden lg:inline">KT</span>
                <span className="lg:hidden">Kitchen Tools</span>
              </>
            ) : (
              "Kitchen Tools"
            )}
          </span>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-800"
            onClick={onNavigate}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          <GroupLabel>Main</GroupLabel>
          <ul className="space-y-1">
            {MAIN.map((item) => {
              const Icon = item.icon;
              // Own active-state logic (instead of NavLink's) so a child section such as
              // Reviews also marks its parent (Products) as the current page for screen readers.
              const active =
                (item.end ? pathname === item.path : pathname.startsWith(item.path)) ||
                !!item.alsoActiveFor?.some((p) => pathname.startsWith(p));
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={onNavigate}
                    title={collapsed ? item.name : undefined}
                    aria-current={active ? "page" : undefined}
                    className={linkClass(active)}
                  >
                    <Icon size={20} className="flex-shrink-0" />
                    <span className={cx("whitespace-nowrap", labelClass)}>{item.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <GroupLabel>Website management</GroupLabel>
          <div>
            <button
              type="button"
              onClick={() => setWebsiteOpen((o) => !o)}
              aria-expanded={websiteOpen}
              title={collapsed ? "Website pages" : undefined}
              className={cx(linkClass(false), "w-full", inWebsite && !websiteOpen && "text-white bg-slate-800")}
            >
              <Globe size={20} className="flex-shrink-0" />
              <span className={cx("whitespace-nowrap flex-1 text-left", labelClass)}>Website pages</span>
              <ChevronDown
                size={16}
                className={cx("transition-transform", websiteOpen && "rotate-180", labelClass)}
              />
            </button>
            {websiteOpen && (
              <ul className={cx("mt-1 space-y-1 ml-5 border-l border-slate-700 pl-3", labelClass)}>
                {WEBSITE_PAGES.map((p) => (
                  <li key={p.path}>
                    <NavLink
                      to={p.path}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cx(
                          "block rounded-lg px-3 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400",
                          isActive ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                        )
                      }
                    >
                      {p.name}
                    </NavLink>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <GroupLabel>System management</GroupLabel>
          <ul>
            <li>
              <NavLink
                to="/admin/settings"
                onClick={onNavigate}
                title={collapsed ? "Settings" : undefined}
                className={({ isActive }) => linkClass(isActive)}
              >
                <Settings size={20} className="flex-shrink-0" />
                <span className={cx("whitespace-nowrap", labelClass)}>Settings</span>
              </NavLink>
            </li>
          </ul>
        </nav>
      </aside>
    </>
  );
}
