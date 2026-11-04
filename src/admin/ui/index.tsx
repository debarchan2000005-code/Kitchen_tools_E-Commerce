import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Link, NavLink } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Inbox,
  Loader2,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  normalizeOrderStatus,
  normalizePaymentStatus,
  orderStatusLabel,
  paymentStatusLabel,
} from "../../lib/orderStatus";

/* ------------------------------------------------------------------ *
 * Admin design system
 *
 * Colour language (used the same way on every page):
 *   blue   = primary / add / edit / navigation
 *   green  = save, confirm, success, paid, delivered, in stock
 *   red    = delete, remove, cancel, out of stock, errors
 *   amber  = pending, warning, low stock, awaiting payment
 *   gray   = secondary actions, neutral info, disabled
 * ------------------------------------------------------------------ */

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/* ------------------------------ Buttons ---------------------------- */

type ButtonVariant = "primary" | "success" | "danger" | "secondary" | "warning";

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500",
  success: "bg-green-600 text-white hover:bg-green-700 focus-visible:ring-green-500",
  danger: "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500",
  warning: "bg-amber-500 text-white hover:bg-amber-600 focus-visible:ring-amber-400",
  secondary:
    "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 focus-visible:ring-gray-400",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  icon?: LucideIcon;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  loading,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        size === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2.5 text-sm",
        BUTTON_STYLES[variant],
        className
      )}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  );
}

/** Link that looks like a Button (for navigation). */
export function ButtonLink({
  to,
  variant = "primary",
  size = "md",
  icon: Icon,
  children,
  className,
}: {
  to: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
        size === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2.5 text-sm",
        BUTTON_STYLES[variant],
        className
      )}
    >
      {Icon && <Icon size={16} />}
      {children}
    </Link>
  );
}

type IconTone = "edit" | "delete" | "neutral";
const ICON_TONES: Record<IconTone, string> = {
  edit: "text-blue-600 hover:bg-blue-50 focus-visible:ring-blue-500",
  delete: "text-red-600 hover:bg-red-50 focus-visible:ring-red-500",
  neutral: "text-gray-500 hover:bg-gray-100 focus-visible:ring-gray-400",
};

export function IconButton({
  icon: Icon,
  label,
  tone = "neutral",
  className,
  ...rest
}: {
  icon: LucideIcon;
  label: string;
  tone?: IconTone;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "p-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2",
        "disabled:opacity-40 disabled:cursor-not-allowed",
        ICON_TONES[tone],
        className
      )}
      {...rest}
    >
      <Icon size={18} />
    </button>
  );
}

/* ------------------------------ Badges ----------------------------- */

export type Tone = "green" | "amber" | "red" | "blue" | "gray";
const BADGE_TONES: Record<Tone, string> = {
  green: "bg-green-50 text-green-700 border-green-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  gray: "bg-gray-100 text-gray-600 border-gray-200",
};
const DOT_TONES: Record<Tone, string> = {
  green: "bg-green-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  blue: "bg-blue-500",
  gray: "bg-gray-400",
};

export function Badge({ tone = "gray", children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        BADGE_TONES[tone]
      )}
    >
      {dot && <span className={cx("h-1.5 w-1.5 rounded-full", DOT_TONES[tone])} />}
      {children}
    </span>
  );
}

export function orderStatusTone(raw?: string | null): Tone {
  switch (normalizeOrderStatus(raw)) {
    case "delivered": return "green";
    case "out for delivery": return "blue";
    case "cancelled": return "red";
    default: return "amber";
  }
}
export function OrderStatusBadge({ status }: { status?: string | null }) {
  return <Badge tone={orderStatusTone(status)}>{orderStatusLabel(status)}</Badge>;
}
export function PaymentBadge({ status }: { status?: string | null }) {
  return (
    <Badge tone={normalizePaymentStatus(status) === "paid" ? "green" : "amber"}>
      {paymentStatusLabel(status)}
    </Badge>
  );
}
export function StockBadge({ qty, lowThreshold }: { qty: number; lowThreshold: number }) {
  if (qty <= 0) return <Badge tone="red">Out of stock</Badge>;
  if (qty <= lowThreshold) return <Badge tone="amber">Low stock</Badge>;
  return <Badge tone="green">In stock</Badge>;
}

/* ------------------------------- Layout ---------------------------- */

export function Card({ children, className, padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <div className={cx("bg-white rounded-xl border border-gray-200 shadow-soft", padded && "p-4 sm:p-5", className)}>
      {children}
    </div>
  );
}

export function CardTitle({ title, action, description }: { title: string; action?: ReactNode; description?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        {description && <p className="text-sm text-gray-500 mt-0.5">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  tabs,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  tabs?: { to: string; label: string; end?: boolean }[];
}) {
  return (
    <div className="mb-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
          {description && <p className="text-sm text-gray-500 mt-1">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 flex-shrink-0">{actions}</div>}
      </div>
      {tabs && <SectionTabs tabs={tabs} />}
    </div>
  );
}

/** Route-based tabs, used where two screens belong to one section. */
export function SectionTabs({ tabs }: { tabs: { to: string; label: string; end?: boolean }[] }) {
  return (
    <nav className="mt-4 flex gap-1 border-b border-gray-200 overflow-x-auto" aria-label="Section">
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          className={({ isActive }) =>
            cx(
              "px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors",
              isActive
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"
            )
          }
        >
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}

const STAT_TONES: Record<Tone, string> = {
  green: "bg-green-50 text-green-600",
  amber: "bg-amber-50 text-amber-600",
  red: "bg-red-50 text-red-600",
  blue: "bg-blue-50 text-blue-600",
  gray: "bg-gray-100 text-gray-500",
};

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "blue",
  to,
  hint,
}: {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  to?: string;
  hint?: string;
}) {
  const body = (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-gray-500 truncate">{label}</p>
        <p className="text-2xl font-semibold text-gray-900 mt-1 truncate tabular-nums">{value}</p>
        {hint && <p className="text-xs text-gray-400 mt-1 truncate">{hint}</p>}
      </div>
      {Icon && (
        <div className={cx("p-2.5 rounded-lg flex-shrink-0", STAT_TONES[tone])}>
          <Icon size={20} />
        </div>
      )}
    </div>
  );
  const cls = "bg-white rounded-xl border border-gray-200 shadow-soft p-4 sm:p-5 block";
  return to ? (
    <Link to={to} className={cx(cls, "hover:border-blue-300 transition-colors")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/* ------------------------- Loading / empty / error ----------------- */

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500" role="status">
      <Loader2 size={18} className="animate-spin" />
      {label}
    </div>
  );
}

export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-gray-100" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <div className="skeleton h-10 w-10 flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-1/3" />
            <div className="skeleton h-3 w-1/5" />
          </div>
          <div className="skeleton h-5 w-20 hidden sm:block" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
  icon: Icon = Inbox,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-2 py-14 px-4">
      <div className="p-3 rounded-full bg-gray-100 text-gray-400">
        <Icon size={24} />
      </div>
      <p className="font-medium text-gray-800">{title}</p>
      {message && <p className="text-sm text-gray-500 max-w-sm">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-2 py-14 px-4" role="alert">
      <div className="p-3 rounded-full bg-red-50 text-red-500">
        <AlertCircle size={24} />
      </div>
      <p className="font-medium text-gray-800">Couldn’t load this data</p>
      <p className="text-sm text-gray-500 max-w-md">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2">
          Try again
        </Button>
      )}
    </div>
  );
}

export function InlineMessage({ tone, children }: { tone: "success" | "error" | "info"; children: ReactNode }) {
  const styles = {
    success: "bg-green-50 text-green-700 border-green-200",
    error: "bg-red-50 text-red-700 border-red-200",
    info: "bg-blue-50 text-blue-700 border-blue-200",
  }[tone];
  const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? AlertCircle : Info;
  return (
    <div className={cx("flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-sm", styles)} role={tone === "error" ? "alert" : "status"}>
      <Icon size={16} className="mt-0.5 flex-shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/* ------------------------------- Modal ----------------------------- */

let scrollLocks = 0;
let scrollOriginal = "";
function acquireScrollLock() {
  if (scrollLocks === 0) {
    scrollOriginal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  scrollLocks++;
}
function releaseScrollLock() {
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) document.body.style.overflow = scrollOriginal;
}

const MODAL_SIZES = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  size = "md",
  persistent = false,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof MODAL_SIZES;
  /** When true, clicking the backdrop does not close (used for forms with unsaved work). */
  persistent?: boolean;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Reference-counted page scroll lock: stacked modals (e.g. a form with the
  // image cropper on top) can open and close in any order, or unmount together,
  // and scrolling is restored exactly once, when the LAST one is gone.
  useEffect(() => {
    if (!open) return;
    acquireScrollLock();
    return releaseScrollLock;
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4"
      onMouseDown={(e) => {
        if (!persistent && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          "bg-white w-full flex flex-col shadow-soft-lg",
          "rounded-t-2xl sm:rounded-xl max-h-[92vh] sm:max-h-[90vh]",
          MODAL_SIZES[size]
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-gray-200">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-gray-900 truncate">
              {title}
            </h2>
            {subtitle && <p className="text-sm text-gray-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  tone = "danger",
  loading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  tone?: "danger" | "primary" | "warning";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      size="sm"
      onClose={loading ? () => {} : onCancel}
      persistent
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-gray-600 leading-6">{message}</div>
    </Modal>
  );
}

/* -------------------------------- Toasts --------------------------- */

interface ToastItem {
  id: number;
  tone: "success" | "error" | "info";
  text: string;
}
interface ToastApi {
  success: (text: string) => void;
  error: (text: string) => void;
  info: (text: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const push = useCallback((tone: ToastItem["tone"], text: string) => {
    const id = nextId.current++;
    setItems((prev) => [...prev, { id, tone, text }]);
    window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), tone === "error" ? 7000 : 4000);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (t) => push("success", t),
      error: (t) => push("error", t),
      info: (t) => push("info", t),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fixed z-[70] bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-96 space-y-2 pointer-events-none" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto bg-white rounded-lg border border-gray-200 shadow-soft-lg p-3 flex items-start gap-2.5">
            {t.tone === "success" ? (
              <CheckCircle2 size={18} className="text-green-600 mt-0.5 flex-shrink-0" />
            ) : t.tone === "error" ? (
              <AlertCircle size={18} className="text-red-600 mt-0.5 flex-shrink-0" />
            ) : (
              <Info size={18} className="text-blue-600 mt-0.5 flex-shrink-0" />
            )}
            <p className="text-sm text-gray-800 flex-1 break-words">{t.text}</p>
            <button
              type="button"
              aria-label="Dismiss"
              className="text-gray-400 hover:text-gray-600"
              onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

/* ------------------------------ Form fields ------------------------ */

const CONTROL =
  "w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 " +
  "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500";

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  error?: string | null;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}

export function TextInput({
  invalid,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input className={cx(CONTROL, invalid ? "border-red-400" : "border-gray-300", className)} {...rest} />;
}

export function TextArea({
  invalid,
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea className={cx(CONTROL, invalid ? "border-red-400" : "border-gray-300", className)} {...rest} />;
}

export function Select({
  invalid,
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select className={cx(CONTROL, invalid ? "border-red-400" : "border-gray-300", className)} {...rest}>
      {children}
    </select>
  );
}

export function Toggle({
  on,
  onChange,
  label,
  disabled,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cx(
        "relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-1",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        on ? "bg-green-500" : "bg-gray-300"
      )}
    >
      <span
        className={cx(
          "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
          on ? "translate-x-5" : "translate-x-0.5"
        )}
      />
    </button>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cx("relative", className)}>
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cx(CONTROL, "border-gray-300 pl-9")}
      />
    </div>
  );
}

/* ----------------------------- Pagination -------------------------- */

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
  pageSizes = [10, 20, 50],
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
  onPageSize?: (n: number) => void;
  pageSizes?: number[];
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, totalPages);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(total, current * pageSize);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-gray-200 text-sm text-gray-600">
      <p>
        {total === 0 ? "No results" : `Showing ${from}–${to} of ${total}`}
      </p>
      <div className="flex items-center gap-3">
        {onPageSize && (
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm"
          >
            {pageSizes.map((s) => (
              <option key={s} value={s}>
                {s} per page
              </option>
            ))}
          </select>
        )}
        <div className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label="Previous page" disabled={current <= 1} onClick={() => onPage(current - 1)} />
          <span className="px-2 tabular-nums">
            {current} / {totalPages}
          </span>
          <IconButton icon={ChevronRight} label="Next page" disabled={current >= totalPages} onClick={() => onPage(current + 1)} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Tables ---------------------------- */

export function Th({ children, className, align = "left" }: { children?: ReactNode; className?: string; align?: "left" | "right" | "center" }) {
  return (
    <th
      scope="col"
      className={cx(
        "px-4 py-3 text-xs font-medium text-gray-500 bg-gray-50 border-b border-gray-200 whitespace-nowrap",
        align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left",
        className
      )}
    >
      {children}
    </th>
  );
}

export function SortableTh({
  label,
  active,
  direction,
  onClick,
  align = "left",
}: {
  label: string;
  active: boolean;
  direction: "asc" | "desc";
  onClick: () => void;
  align?: "left" | "right";
}) {
  return (
    <th
      scope="col"
      aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
      className={cx(
        "px-4 py-3 text-xs font-medium bg-gray-50 border-b border-gray-200 whitespace-nowrap",
        align === "right" ? "text-right" : "text-left"
      )}
    >
      <button
        type="button"
        onClick={onClick}
        className={cx(
          "inline-flex items-center gap-1 hover:text-gray-900 focus:outline-none focus-visible:underline",
          active ? "text-gray-900" : "text-gray-500"
        )}
      >
        {label}
        <span aria-hidden className="text-[10px]">
          {active ? (direction === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );
}

export function Td({ children, className, align = "left" }: { children?: ReactNode; className?: string; align?: "left" | "right" | "center" }) {
  return (
    <td
      className={cx(
        "px-4 py-3 text-sm text-gray-700 align-middle",
        align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left",
        className
      )}
    >
      {children}
    </td>
  );
}
