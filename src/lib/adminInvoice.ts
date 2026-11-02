import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { OrderItemRow, OrderRow } from "./orders";
import { orderStatusLabel, paymentStatusLabel } from "./orderStatus";

/**
 * Seller details printed on the invoice. All optional: anything missing is
 * simply left off. They come from Settings -> Store identity.
 */
export interface InvoiceSeller {
  store_name?: string | null;
  address?: string | null;
  business_city?: string | null;
  business_state?: string | null;
  business_pincode?: string | null;
  business_country?: string | null;
  phone_1?: string | null;
  store_email?: string | null;
}

// jsPDF's built-in fonts have no "₹" glyph (it prints as a stray character),
// so invoices use "Rs." which renders correctly everywhere.
const money = (v: number | string | null | undefined) =>
  `Rs. ${(Number(v) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export function invoiceFileName(order: Pick<OrderRow, "order_number">) {
  return `Invoice_${order.order_number}.pdf`;
}

export function generateInvoice(
  order: OrderRow,
  items: OrderItemRow[],
  seller: InvoiceSeller = {}
) {
  const doc = new jsPDF();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const left = 14;
  const right = pageW - 14;
  const dark: [number, number, number] = [30, 41, 59];
  const muted: [number, number, number] = [100, 116, 139];

  // ---- Header: seller (left) / invoice meta (right)
  doc.setTextColor(...dark);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(seller.store_name || "UrbanSpoonery", left, 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  const cityLine = [seller.business_city, seller.business_state, seller.business_pincode]
    .filter(Boolean)
    .join(", ");
  const sellerLines = [
    ...(seller.address ? doc.splitTextToSize(seller.address, 90) : []),
    cityLine,
    seller.business_country || "",
    seller.phone_1 ? `Phone: ${seller.phone_1}` : "",
    seller.store_email ? `Email: ${seller.store_email}` : "",
  ].filter(Boolean) as string[];
  let sy = 27;
  sellerLines.forEach((line) => {
    doc.text(line, left, sy);
    sy += 4.5;
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...dark);
  doc.text("INVOICE", right, 20, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  const created = new Date(order.created_at);
  const meta = [
    `Invoice no: INV-${order.order_number}`,
    `Order no: ${order.order_number}`,
    `Date: ${isNaN(created.getTime()) ? "-" : created.toLocaleDateString("en-IN")}`,
    `Payment: ${order.payment_method || "-"} (${paymentStatusLabel(order.payment_status)})`,
    `Order status: ${orderStatusLabel(order.status)}`,
  ];
  let my = 27;
  meta.forEach((line) => {
    doc.text(line, right, my, { align: "right" });
    my += 4.5;
  });

  // ---- Bill to / Ship to
  const blockTop = Math.max(sy, my) + 8;
  doc.setDrawColor(226, 232, 240);
  doc.line(left, blockTop - 4, right, blockTop - 4);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...dark);
  doc.text("Billed to", left, blockTop + 2);
  doc.text("Ship to", pageW / 2 + 4, blockTop + 2);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const customerLines = [
    order.customer_name,
    order.customer_email,
    order.customer_phone,
  ].filter(Boolean) as string[];
  const shipLines = [
    ...(order.shipping_address ? doc.splitTextToSize(order.shipping_address, pageW / 2 - 24) : []),
    [order.shipping_city, order.shipping_state].filter(Boolean).join(", "),
    order.shipping_pincode || "",
  ].filter(Boolean) as string[];

  let cy = blockTop + 9;
  customerLines.forEach((l) => {
    doc.text(l, left, cy);
    cy += 5;
  });
  let shy = blockTop + 9;
  shipLines.forEach((l) => {
    doc.text(l, pageW / 2 + 4, shy);
    shy += 5;
  });

  // ---- Items
  autoTable(doc, {
    startY: Math.max(cy, shy) + 6,
    head: [["Product", "Qty", "Price", "Total"]],
    body: items.map((item) => [
      item.product_name,
      String(item.quantity),
      money(item.price),
      money(item.total),
    ]),
    headStyles: { fillColor: dark, textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 9.5, cellPadding: 3 },
    columnStyles: {
      1: { halign: "center", cellWidth: 18 },
      2: { halign: "right", cellWidth: 34 },
      3: { halign: "right", cellWidth: 36 },
    },
  });

  // ---- Totals
  let y = (doc as any).lastAutoTable.finalY + 10;
  if (y > pageH - 50) {
    doc.addPage();
    y = 20;
  }
  const labelX = right - 70;
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...muted);
  doc.text("Subtotal", labelX, y);
  doc.text(money(order.subtotal), right, y, { align: "right" });
  y += 6;
  doc.text("Shipping", labelX, y);
  doc.text(Number(order.shipping_cost) ? money(order.shipping_cost) : "Free", right, y, {
    align: "right",
  });
  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.line(labelX, y, right, y);
  y += 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...dark);
  doc.text("Grand total", labelX, y);
  doc.text(money(order.total), right, y, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  doc.text(
    `Thank you for shopping with ${seller.store_name || "UrbanSpoonery"}!`,
    left,
    Math.min(y + 18, pageH - 12)
  );

  doc.save(invoiceFileName(order));
}
