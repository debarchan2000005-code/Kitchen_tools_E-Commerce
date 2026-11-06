import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuthContext } from "../contexts/CustomerAuthContext";
import { generateInvoice } from "../lib/invoice";
import {
  CheckCircle,
  Truck,
  Home,
  XCircle,
  FileDown,
  Copy,
  Check,
  RefreshCw,
  Calendar,
  CreditCard,
  Clock,
  AlertTriangle,
  Package,
} from "lucide-react";

type StepKey = "pending" | "out for delivery" | "delivered";

const STEPS: {
  key: StepKey;
  label: string;
  short: string;
  description: string;
  icon: typeof CheckCircle;
}[] = [
  {
    key: "pending",
    label: "Order Received",
    short: "Received",
    description: "We've received your order and will pack it shortly.",
    icon: CheckCircle,
  },
  {
    key: "out for delivery",
    label: "Out for Delivery",
    short: "On the way",
    description: "Our delivery person has left with your order.",
    icon: Truck,
  },
  {
    key: "delivered",
    label: "Delivered",
    short: "Delivered",
    description: "Your order has been delivered successfully.",
    icon: Home,
  },
];

function timeAgo(date: Date) {
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OrderTrackingPage() {
  const { orderNumber } = useParams();
  const { user } = useAuthContext();
  const [order, setOrder] = useState<any>(null);
  const [notFound, setNotFound] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [, setTick] = useState(0);

  const refreshOrder = useCallback(
    async (isActive: () => boolean = () => true) => {
      if (!orderNumber || !user?.id) return;

      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("order_number", orderNumber)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!isActive()) return;

      if (error) {
        console.error("Error loading order:", error);
        return;
      }

      if (!data) {
        setNotFound(true);
        return;
      }

      setNotFound(false);
      setOrder(data);
      setLastSynced(new Date());
    },
    [orderNumber, user?.id]
  );

  useEffect(() => {
    if (!orderNumber || !user?.id) return;

    let active = true;
    const isActive = () => active;

    refreshOrder(isActive);

    const channel = supabase
      .channel(`track-order-${user.id}-${orderNumber}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.new && payload.new.order_number === orderNumber) {
            setOrder(payload.new);
            setLastSynced(new Date());
          }
        }
      )
      .subscribe();

    const interval = setInterval(() => refreshOrder(isActive), 5000);

    return () => {
      active = false;
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [orderNumber, user?.id, refreshOrder]);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  async function handleManualRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    await refreshOrder();
    setTimeout(() => setRefreshing(false), 600);
  }

  async function handleCopy() {
    if (!order?.order_number) return;
    try {
      await navigator.clipboard.writeText(order.order_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }

  async function handleCancelOrder() {
    if (cancelling || !order) return;

    setCancelling(true);
    setCancelError(null);

    const { data, error } = await supabase.rpc("cancel_order", { order_id: order.id });

    setCancelling(false);
    setShowCancelModal(false);

    if (error) {
      const code = error.message || "";
      if (code.includes("ALREADY_DELIVERED")) {
        setCancelError("This order has already been delivered and can no longer be cancelled.");
      } else if (code.includes("ALREADY_CANCELLED")) {
        setCancelError("This order is already cancelled.");
      } else if (code.includes("ORDER_NOT_FOUND") || code.includes("NOT_AUTHENTICATED")) {
        setCancelError("This order could not be found or does not belong to your account.");
      } else {
        setCancelError(
          "Something went wrong while cancelling your order. Please check your connection and try again."
        );
      }
      return;
    }

    setOrder(data);
    setLastSynced(new Date());
  }

  async function handleDownloadInvoice() {
    if (!order) return;
    setDownloadingInvoice(true);
    setInvoiceError(null);
    try {
      const { data: items, error } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", order.id);

      if (error) throw error;
      generateInvoice(order, items || []);
    } catch (err) {
      console.error("Invoice generation failed:", err);
      setInvoiceError("Couldn't generate the invoice right now. Please try again.");
    } finally {
      setDownloadingInvoice(false);
    }
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4 text-center px-4">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center">
          <Package className="w-8 h-8 text-gray-400" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Order not found</h1>
        <p className="text-gray-500 max-w-sm text-sm sm:text-base">
          We couldn't find that order, or it isn't associated with this account. Double-check the
          order number, or sign in to the account it was placed with.
        </p>
        <Link
          to="/"
          className="mt-2 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-xl transition"
        >
          <Home className="w-4 h-4" />
          Back to home
        </Link>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-gray-50 py-6 sm:py-10 px-4">
        <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-8 animate-pulse">
          <div className="h-7 w-40 bg-gray-200 rounded mb-6" />
          <div className="h-4 w-28 bg-gray-200 rounded mb-2" />
          <div className="h-6 w-56 bg-gray-200 rounded mb-8" />
          <div className="h-16 bg-gray-100 rounded-xl mb-6" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="h-20 bg-gray-100 rounded-xl" />
            <div className="h-20 bg-gray-100 rounded-xl" />
            <div className="h-20 bg-gray-100 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  const status: string = (order.status || "pending").toLowerCase();
  const isCancelled = status === "cancelled";
  const isOwner = !!user && order.user_id === user.id;
  const canCancel = isOwner && status !== "delivered" && !isCancelled;

  const currentStep =
    status === "out for delivery" ? 1 : status === "delivered" ? 2 : isCancelled ? -1 : 0;

  const badge = isCancelled
    ? { text: "Cancelled", cls: "bg-red-100 text-red-700 ring-red-200" }
    : status === "delivered"
    ? { text: "Delivered", cls: "bg-green-100 text-green-700 ring-green-200" }
    : status === "out for delivery"
    ? { text: "Out for Delivery", cls: "bg-yellow-100 text-yellow-800 ring-yellow-200" }
    : { text: "Order Received", cls: "bg-blue-100 text-blue-700 ring-blue-200" };

  const paymentStatus: string = order.payment_status || "—";
  const paid = paymentStatus.toLowerCase() === "paid";
  const paymentCls = paid
    ? "text-green-700 bg-green-100"
    : paymentStatus.toLowerCase() === "unpaid" || paymentStatus.toLowerCase() === "pending"
    ? "text-amber-700 bg-amber-100"
    : "text-gray-700 bg-gray-200";

  const updatedAt = order.updated_at || order.created_at;
  const progressPercent = currentStep <= 0 ? 0 : (currentStep / (STEPS.length - 1)) * 100;

  return (
    <div className="min-h-screen bg-gray-50 py-6 sm:py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-8">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Track your Order</h1>
              <p className="mt-1 text-xs sm:text-sm text-gray-500 flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                </span>
                Live updates{lastSynced ? ` · synced ${timeAgo(lastSynced)}` : ""}
              </p>
            </div>
            <button
              onClick={handleManualRefresh}
              aria-label="Refresh order status"
              title="Refresh"
              className="shrink-0 w-10 h-10 rounded-full border border-gray-200 bg-white hover:bg-gray-50 active:scale-95 flex items-center justify-center text-gray-600 transition"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Order number + status */}
          <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-gray-50 border border-gray-100 rounded-xl p-4">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-gray-500 font-medium">
                Order Number
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <h2 className="text-base sm:text-lg font-bold text-gray-900 break-all">
                  {order.order_number}
                </h2>
                <button
                  onClick={handleCopy}
                  aria-label="Copy order number"
                  title="Copy order number"
                  className="shrink-0 p-1.5 rounded-md hover:bg-gray-200 text-gray-500 transition"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-green-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <span
              className={`self-start sm:self-auto inline-flex items-center px-3.5 py-1.5 rounded-full text-sm font-semibold ring-1 ring-inset whitespace-nowrap ${badge.cls}`}
            >
              {badge.text}
            </span>
          </div>

          {/* Cancelled banner */}
          {isCancelled && (
            <div className="mt-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
              <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-red-700">This order has been cancelled.</p>
                <p className="text-sm text-red-600 mt-0.5">
                  If you have already paid, your refund will be processed shortly.
                </p>
              </div>
            </div>
          )}

          {/* Progress tracker */}
          {!isCancelled && (
            <div className="mt-8">
              <div className="relative">
                {/* track */}
                <div className="absolute left-[16.66%] right-[16.66%] top-5 sm:top-6 h-1 bg-gray-200 rounded-full" />
                {/* fill */}
                <div
                  className="absolute left-[16.66%] top-5 sm:top-6 h-1 bg-green-500 rounded-full transition-all duration-700 ease-out"
                  style={{ width: `calc((100% - 33.32%) * ${progressPercent / 100})` }}
                />
                <ol className="relative grid grid-cols-3">
                  {STEPS.map((step, i) => {
                    const Icon = step.icon;
                    const done = currentStep > i;
                    const active = currentStep === i;
                    const reached = currentStep >= i;
                    return (
                      <li key={step.key} className="flex flex-col items-center text-center px-1">
                        <div
                          className={`relative w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border-2 transition-all duration-500 ${
                            reached
                              ? "bg-green-500 border-green-500 text-white"
                              : "bg-white border-gray-300 text-gray-400"
                          } ${active ? "ring-4 ring-green-100" : ""}`}
                        >
                          {active && currentStep < 2 && (
                            <span className="absolute inset-0 rounded-full bg-green-400 opacity-30 animate-ping" />
                          )}
                          {done ? (
                            <Check className="w-5 h-5 sm:w-6 sm:h-6 relative" />
                          ) : (
                            <Icon className="w-5 h-5 sm:w-6 sm:h-6 relative" />
                          )}
                        </div>
                        <p
                          className={`mt-2 text-xs sm:text-sm font-semibold leading-tight ${
                            reached ? "text-gray-900" : "text-gray-400"
                          }`}
                        >
                          <span className="sm:hidden">{step.short}</span>
                          <span className="hidden sm:inline">{step.label}</span>
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Current step message */}
              <div className="mt-6 bg-blue-50 border border-blue-100 rounded-xl p-4 sm:p-5">
                <h3 className="font-bold text-gray-900 mb-1">Delivery Details</h3>
                <p className="text-sm sm:text-base text-gray-700">
                  {STEPS[Math.max(currentStep, 0)].description}
                </p>
              </div>
            </div>
          )}

          {/* Info cards */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-gray-50 border border-gray-100 rounded-xl p-4">
              <div className="flex items-center gap-2 text-gray-500 text-xs sm:text-sm">
                <CreditCard className="w-4 h-4" />
                Payment Status
              </div>
              <span
                className={`mt-2 inline-block px-2.5 py-1 rounded-full text-sm font-semibold capitalize ${paymentCls}`}
              >
                {paymentStatus}
              </span>
            </div>

            <div className="bg-gray-50 border border-gray-100 rounded-xl p-4">
              <div className="flex items-center gap-2 text-gray-500 text-xs sm:text-sm">
                <Calendar className="w-4 h-4" />
                Estimated Delivery
              </div>
              <p className="mt-2 font-bold text-gray-900 text-sm sm:text-base">
                {formatDate(order.estimated_delivery)}
              </p>
            </div>

            <div className="bg-gray-50 border border-gray-100 rounded-xl p-4">
              <div className="flex items-center gap-2 text-gray-500 text-xs sm:text-sm">
                <Clock className="w-4 h-4" />
                Last Updated
              </div>
              <p className="mt-2 font-bold text-gray-900 text-sm sm:text-base">
                {formatDateTime(updatedAt)}
              </p>
            </div>
          </div>

          {/* Errors */}
          {cancelError && (
            <div
              role="alert"
              className="mt-6 bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cancelError}</span>
            </div>
          )}
          {invoiceError && (
            <div
              role="alert"
              className="mt-4 bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{invoiceError}</span>
            </div>
          )}

          {/* Actions */}
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleDownloadInvoice}
              disabled={downloadingInvoice}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-gray-900 hover:bg-black disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold px-5 py-3 rounded-xl transition active:scale-[0.98]"
            >
              {downloadingInvoice ? (
                <RefreshCw className="w-5 h-5 animate-spin" />
              ) : (
                <FileDown className="w-5 h-5" />
              )}
              {downloadingInvoice ? "Preparing..." : "Download Invoice"}
            </button>

            <Link
              to="/"
              className="flex-1 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-3 rounded-xl transition active:scale-[0.98]"
            >
              <Home className="w-5 h-5" />
              Back to Home
            </Link>

            {canCancel && (
              <button
                onClick={() => setShowCancelModal(true)}
                disabled={cancelling}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-white border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-60 disabled:cursor-not-allowed font-semibold px-5 py-3 rounded-xl transition active:scale-[0.98]"
              >
                <XCircle className="w-5 h-5" />
                Cancel Order
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Cancel confirmation modal */}
      {showCancelModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4"
          onClick={() => !cancelling && setShowCancelModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-title"
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
            <h3 id="cancel-title" className="text-lg font-bold text-gray-900">
              Cancel this order?
            </h3>
            <p className="mt-1 text-sm text-gray-600">
              Order <span className="font-semibold break-all">{order.order_number}</span> will be
              cancelled. This can't be undone.
            </p>
            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
              <button
                onClick={() => setShowCancelModal(false)}
                disabled={cancelling}
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-60 transition"
              >
                Keep Order
              </button>
              <button
                onClick={handleCancelOrder}
                disabled={cancelling}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-60 transition"
              >
                {cancelling && <RefreshCw className="w-4 h-4 animate-spin" />}
                {cancelling ? "Cancelling..." : "Yes, Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}