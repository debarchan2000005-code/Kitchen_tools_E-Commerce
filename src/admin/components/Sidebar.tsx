import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  BarChart3,
  ChevronDown,
  FolderTree,
  Globe,
  LayoutDashboard,
  Package,
  ReceiptText,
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
  alsoActiveFor?: string[];
}

const MAIN: NavItem[] = [
  { name: "Dashboard", icon: LayoutDashboard, path: "/admin", end: true },
  { name: "Orders", icon: ShoppingCart, path: "/admin/orders" },
  {
    name: "Products",
    icon: Package,
    path: "/admin/products",
    alsoActiveFor: ["/admin/reviews"],
  },
  { name: "Categories", icon: FolderTree, path: "/admin/categories" },
  { name: "Customers", icon: Users, path: "/admin/customers" },
  { name: "Users", icon: UserCheck, path: "/admin/users" },
  {
    name: "Invoice management",
    icon: ReceiptText,
    path: "/admin/invoice-management",
  },
];

const WEBSITE_PAGES = [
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
  const inWebsite = WEBSITE_PAGES.some((page) => pathname.startsWith(page.path));
  const [websiteOpen, setWebsiteOpen] = useState(inWebsite);

  useEffect(() => {
    if (inWebsite) setWebsiteOpen(true);
  }, [inWebsite]);

  // The same labels, groups, order and dropdown are used at every screen size.
  // The collapsed state is retained only for the existing desktop layout control.
  const labelClass = collapsed ? "lg:hidden" : "";

  const linkClass = (active: boolean) =>
    cx(
      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
      "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400",
      active
        ? "bg-blue-600 text-white"
        : "text-slate-300 hover:bg-slate-800 hover:text-white"
    );

  function GroupLabel({ children }: { children: string }) {
    return (
      <p className={cx("px-3 pt-5 pb-1.5 text-xs font-medium text-slate-500", labelClass)}>
        {children}
      </p>
    );
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 lg:hidden"
          onClick={onNavigate}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Admin navigation"
        className={cx(
          "fixed left-0 top-0 z-50 flex h-screen flex-shrink-0 flex-col bg-slate-900 text-white transition-all duration-200",
          "lg:sticky lg:z-auto",
          collapsed ? "lg:w-[72px]" : "lg:w-64",
          "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex h-16 flex-shrink-0 items-center justify-between border-b border-slate-800 px-4">
          <span className="overflow-hidden whitespace-nowrap text-lg font-semibold">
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
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 lg:hidden"
            onClick={onNavigate}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-1">
          <GroupLabel>Main</GroupLabel>
          <ul className="space-y-1">
            {MAIN.map((item) => {
              const Icon = item.icon;
              const active =
                (item.end
                  ? pathname === item.path
                  : pathname.startsWith(item.path)) ||
                !!item.alsoActiveFor?.some((path) => pathname.startsWith(path));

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
                    <span className={cx("whitespace-nowrap", labelClass)}>
                      {item.name}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <GroupLabel>Website management</GroupLabel>
          <div>
            <button
              type="button"
              onClick={() => setWebsiteOpen((open) => !open)}
              aria-expanded={websiteOpen}
              title={collapsed ? "Website pages" : undefined}
              className={cx(
                linkClass(false),
                "w-full",
                inWebsite && !websiteOpen && "bg-slate-800 text-white"
              )}
            >
              <Globe size={20} className="flex-shrink-0" />
              <span className={cx("flex-1 whitespace-nowrap text-left", labelClass)}>
                Website pages
              </span>
              <ChevronDown
                size={16}
                className={cx("transition-transform", websiteOpen && "rotate-180", labelClass)}
              />
            </button>

            {websiteOpen && (
              <ul className={cx("ml-5 mt-1 space-y-1 border-l border-slate-700 pl-3", labelClass)}>
                {WEBSITE_PAGES.map((page) => (
                  <li key={page.path}>
                    <NavLink
                      to={page.path}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cx(
                          "block rounded-lg px-3 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400",
                          isActive
                            ? "bg-blue-600 text-white"
                            : "text-slate-300 hover:bg-slate-800 hover:text-white"
                        )
                      }
                    >
                      {page.name}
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
            <li>
              <NavLink
                to="/admin/analytics"
                onClick={onNavigate}
                title={collapsed ? "Analytics" : undefined}
                className={({ isActive }) => linkClass(isActive)}
              >
                <BarChart3 size={20} className="flex-shrink-0" />
                <span className={cx("whitespace-nowrap", labelClass)}>Analytics</span>
              </NavLink>
            </li>
          </ul>
        </nav>
      </aside>
    </>
  );
}
