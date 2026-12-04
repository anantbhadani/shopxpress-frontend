import { buildQrSvgMarkup } from "./qrCode";

export const parseFirestoreDate = (value) => {
  if (!value) return null;
  if (typeof value?.toDate === "function") return value.toDate();
  if (typeof value?._seconds === "number") return new Date(value._seconds * 1000);
  if (typeof value?.seconds === "number") return new Date(value.seconds * 1000);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const formatAdminOrderDate = (value, includeTime = false) => {
  const date = parseFirestoreDate(value);
  if (!date) return "Recent";
  return includeTime ? date.toLocaleString() : date.toLocaleDateString();
};

const escapeHtml = (input) =>
  String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const buildBarcodePattern = (code) => {
  const text = String(code || "SHOPXPRESS");
  const bars = [];
  let cursor = 4;
  for (let i = 0; i < text.length; i += 1) {
    const charCode = text.charCodeAt(i);
    for (let bit = 0; bit < 4; bit += 1) {
      const width = ((charCode >> bit) & 1) === 1 ? 3 : 1.5;
      bars.push({ x: cursor, w: width });
      cursor += width + (((charCode >> (bit + 1)) & 1) === 1 ? 2.5 : 1.5);
    }
  }
  return { bars, totalWidth: Math.max(180, cursor + 4) };
};

export const isCodOrder = (paymentMethod) =>
  !paymentMethod || paymentMethod === "cod" || paymentMethod === "cash";

export const DEFAULT_SENDER_ADDRESS = {
  name: "ShopXpress Fulfillment Hub",
  addressLine: "Plot 42, Electronics City Phase 1",
  cityStatePin: "Bengaluru, Karnataka - 560100, India",
  phone: "+91 80 4123 4567",
};

const SENDER_STORAGE_KEY = "shopxpress_sender_address";

export const getStoredSenderAddress = () => {
  try {
    const raw = localStorage.getItem(SENDER_STORAGE_KEY);
    if (!raw) return DEFAULT_SENDER_ADDRESS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SENDER_ADDRESS, ...(parsed && typeof parsed === "object" ? parsed : {}) };
  } catch {
    return DEFAULT_SENDER_ADDRESS;
  }
};

export const saveStoredSenderAddress = (sender) => {
  try {
    localStorage.setItem(SENDER_STORAGE_KEY, JSON.stringify(sender));
  } catch {
    // Ignore storage quota issues in restricted browsers.
  }
};

export const buildPaymentQrPayload = (order) => {
  const orderCode = order?.orderId || String(order?.id || "").slice(0, 12).toUpperCase();
  const totalAmount = Number(order?.total || 0).toFixed(2);
  const mode = isCodOrder(order?.paymentMethod) ? "COD" : "PREPAID";
  return `SHOPXPRESS|ORDER:${orderCode}|AMT:INR ${totalAmount}|${mode}`;
};

export const buildPrintableLabelHtml = (order, sender = getStoredSenderAddress()) => {
  const orderCode = order?.orderId || String(order?.id || "").slice(0, 12).toUpperCase();
  const formattedDate = formatAdminOrderDate(order?.createdAt, true);
  const address = order?.shippingAddress || {};
  const items = Array.isArray(order?.items) ? order.items : [];
  const totalQty = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const totalAmount = Number(order?.total || 0).toFixed(2);
  const cod = isCodOrder(order?.paymentMethod);
  const qrSvg = buildQrSvgMarkup(buildPaymentQrPayload(order), 88);
  const { bars, totalWidth } = buildBarcodePattern(orderCode);
  const svgBars = bars
    .map((b) => `<rect x="${b.x}" y="0" width="${b.w}" height="40" fill="#111" />`)
    .join("");

  const itemRows = items
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.name || "Product")}</td>
          <td style="text-align:right;font-weight:700;">x${Number(item.quantity) || 1}</td>
        </tr>
      `
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Shipping Label - #${escapeHtml(orderCode)}</title>
  <style>
    @page { size: 4in 6in; margin: 0.2in; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 12px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      color: #111;
      background: #fff;
    }
    .sticker {
      max-width: 380px;
      margin: 0 auto;
      border: 2px solid #111;
      border-radius: 6px;
      overflow: hidden;
    }
    .row { padding: 10px 12px; border-bottom: 1.5px solid #111; }
    .row:last-child { border-bottom: 0; }
    .header { display: flex; justify-content: space-between; align-items: center; background: #111; color: #fff; }
    .brand { font-size: 16px; font-weight: 800; letter-spacing: -0.3px; }
    .tag { font-size: 10px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
    .barcode-box { text-align: center; }
    .barcode-code { font-family: monospace; font-size: 12px; font-weight: 700; margin-top: 4px; }
    .label-cap { font-size: 9px; font-weight: 800; letter-spacing: 1.1px; text-transform: uppercase; color: #444; margin-bottom: 4px; }
    .recipient-name { font-size: 15px; font-weight: 800; margin-bottom: 2px; }
    .recipient-lines { font-size: 12px; line-height: 1.45; }
    .recipient-grid { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .recipient-col { flex: 1; min-width: 0; }
    .qr-col {
      flex-shrink: 0;
      width: 102px;
      text-align: center;
      border: 1.5px solid #111;
      border-radius: 6px;
      padding: 5px;
      background: #fff;
    }
    .qr-cap { font-size: 8px; font-weight: 800; letter-spacing: 0.8px; text-transform: uppercase; margin-top: 3px; }
    .pin { display: inline-block; margin-top: 4px; font-weight: 800; font-size: 13px; border: 1.5px solid #111; padding: 1px 7px; }
    .cod-box {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: ${cod ? "#111" : "#f4f4f4"};
      color: ${cod ? "#fff" : "#111"};
      font-weight: 800;
      font-size: 13px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    td { padding: 3px 0; border-bottom: 1px dashed #ccc; }
    tr:last-child td { border-bottom: 0; }
    .foot { display: flex; justify-content: space-between; font-size: 10px; color: #333; }
  </style>
</head>
<body>
  <div class="sticker">
    <div class="row header">
      <div class="brand">ShopXpress</div>
      <div class="tag">COURIER STICKER</div>
    </div>
    <div class="row barcode-box">
      <svg width="100%" height="42" viewBox="0 0 ${totalWidth} 40" preserveAspectRatio="none">${svgBars}</svg>
      <div class="barcode-code">ORDER #${escapeHtml(orderCode)}</div>
    </div>
    <div class="row recipient-grid">
      <div class="recipient-col">
        <div class="label-cap">DELIVER TO</div>
        <div class="recipient-name">${escapeHtml(address.fullName || "Customer")}</div>
        <div class="recipient-lines">
          ${escapeHtml(address.address || "")}<br />
          ${escapeHtml(address.city || "")}, ${escapeHtml(address.state || "")}${address.country ? `, ${escapeHtml(address.country)}` : ""}<br />
          Phone: ${escapeHtml(address.phone || "N/A")}
        </div>
        <div class="pin">PIN: ${escapeHtml(address.zipCode || "N/A")}</div>
      </div>
      <div class="qr-col">
        ${qrSvg}
        <div class="qr-cap">${cod ? "SCAN TO PAY" : "ORDER QR"}</div>
      </div>
    </div>
    <div class="row cod-box">
      <span>${cod ? "CASH ON DELIVERY" : "PREPAID ORDER"}</span>
      <span>${cod ? `COLLECT: ₹${totalAmount}` : `PAID: ₹${totalAmount}`}</span>
    </div>
    <div class="row">
      <div class="label-cap">PACKAGE CONTENTS (${totalQty} ${totalQty === 1 ? "ITEM" : "ITEMS"})</div>
      <table>${itemRows}</table>
    </div>
    <div class="row" style="background:#fafafa;">
      <div class="label-cap">FROM (SENDER / RETURN ADDRESS)</div>
      <div style="font-size:11px;line-height:1.45;">
        <strong>${escapeHtml(sender.name || DEFAULT_SENDER_ADDRESS.name)}</strong><br />
        ${escapeHtml(sender.addressLine || DEFAULT_SENDER_ADDRESS.addressLine)}<br />
        ${escapeHtml(sender.cityStatePin || DEFAULT_SENDER_ADDRESS.cityStatePin)}<br />
        Tel: ${escapeHtml(sender.phone || DEFAULT_SENDER_ADDRESS.phone)}
      </div>
    </div>
    <div class="row foot">
      <span>Order Date: ${escapeHtml(formattedDate)}</span>
      <span>Order #${escapeHtml(orderCode)}</span>
    </div>
  </div>
</body>
</html>`;
};
