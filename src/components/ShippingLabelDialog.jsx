import React, { useState } from "react";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { FiEdit2, FiPrinter } from "react-icons/fi";
import {
  buildBarcodePattern,
  buildPaymentQrPayload,
  buildPrintableLabelHtml,
  formatAdminOrderDate,
  getStoredSenderAddress,
  isCodOrder,
  saveStoredSenderAddress,
} from "../utils/shippingLabel";
import { generateQrMatrix } from "../utils/qrCode";

const ShippingLabelDialog = ({ open, order, onClose }) => {
  const [senderAddress, setSenderAddress] = useState(() => getStoredSenderAddress());
  const [editingSender, setEditingSender] = useState(false);

  if (!order) return null;

  const orderCode = order.orderId || String(order.id || "").slice(0, 12).toUpperCase();
  const formattedDate = formatAdminOrderDate(order.createdAt, true);
  const address = order.shippingAddress || {};
  const items = Array.isArray(order.items) ? order.items : [];
  const totalQty = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const cod = isCodOrder(order.paymentMethod);
  const { bars, totalWidth } = buildBarcodePattern(orderCode);
  const qrMatrix = generateQrMatrix(buildPaymentQrPayload(order));
  const qrQuiet = 2;
  const qrViewSize = qrMatrix.length + qrQuiet * 2;

  const handleSenderFieldChange = (field, value) => {
    setSenderAddress((prev) => {
      const next = { ...prev, [field]: value };
      saveStoredSenderAddress(next);
      return next;
    });
  };

  const handlePrint = () => {
    const html = buildPrintableLabelHtml(order, senderAddress);
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.setAttribute("aria-hidden", "true");
    document.body.appendChild(iframe);

    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1000);
    };

    try {
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        cleanup();
        return;
      }
    } catch {
      cleanup();
    }

    const popup = window.open("", "_blank", "width=460,height=680");
    if (popup) {
      popup.document.open();
      popup.document.write(html);
      popup.document.close();
      popup.focus();
      popup.print();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      disableRestoreFocus
      maxWidth="xs"
      fullWidth
      PaperProps={{ className: "sx-dialog-paper" }}
    >
      <DialogTitle sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <FiPrinter aria-hidden="true" color="#ff633e" /> Courier Shipping Sticker
        </span>
        <button
          type="button"
          className="sx-pill-btn sx-pill-btn--ghost"
          style={{ padding: "5px 11px", fontSize: 11 }}
          onClick={() => setEditingSender((v) => !v)}
        >
          <FiEdit2 size={11} aria-hidden="true" /> {editingSender ? "Done" : "Edit Sender"}
        </button>
      </DialogTitle>
      <DialogContent>
        {editingSender && (
          <div style={{ display: "grid", gap: 8, marginBottom: 14, padding: 12, borderRadius: 12, background: "#f7f2ea" }}>
            <TextField
              size="small"
              fullWidth
              label="Sender Name"
              value={senderAddress.name}
              onChange={(e) => handleSenderFieldChange("name", e.target.value)}
            />
            <TextField
              size="small"
              fullWidth
              label="Sender Street Address"
              value={senderAddress.addressLine}
              onChange={(e) => handleSenderFieldChange("addressLine", e.target.value)}
            />
            <TextField
              size="small"
              fullWidth
              label="City, State & PIN"
              value={senderAddress.cityStatePin}
              onChange={(e) => handleSenderFieldChange("cityStatePin", e.target.value)}
            />
            <TextField
              size="small"
              fullWidth
              label="Sender Phone"
              value={senderAddress.phone}
              onChange={(e) => handleSenderFieldChange("phone", e.target.value)}
            />
          </div>
        )}
        <div
          aria-label="Shipping label preview"
          style={{
            border: "2px solid #211d1b",
            borderRadius: 10,
            overflow: "hidden",
            background: "#fff",
            color: "#211d1b",
            fontSize: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "10px 12px",
              background: "#211d1b",
              color: "#fff",
            }}
          >
            <strong style={{ fontFamily: "'Manrope', sans-serif", fontSize: 15 }}>ShopXpress</strong>
            <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "1px" }}>COURIER STICKER</span>
          </div>

          <div style={{ padding: "10px 12px", borderBottom: "1.5px solid #211d1b", textAlign: "center" }}>
            <svg width="100%" height="36" viewBox={`0 0 ${totalWidth} 40`} preserveAspectRatio="none" aria-hidden="true">
              {bars.map((b, idx) => (
                <rect key={idx} x={b.x} y="0" width={b.w} height="40" fill="#211d1b" />
              ))}
            </svg>
            <div style={{ fontFamily: "monospace", fontWeight: 800, marginTop: 4 }}>
              ORDER #{orderCode}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              padding: "10px 12px",
              borderBottom: "1.5px solid #211d1b",
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "1px", color: "#6c635c", marginBottom: 4 }}>
                DELIVER TO
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 2 }}>{address.fullName || "Customer"}</div>
              <div style={{ lineHeight: 1.45 }}>
                {address.address || ""}
                <br />
                {address.city || ""}, {address.state || ""}
                {address.country ? `, ${address.country}` : ""}
                <br />
                Phone: {address.phone || "N/A"}
              </div>
              <div
                style={{
                  display: "inline-block",
                  marginTop: 6,
                  padding: "2px 8px",
                  border: "1.5px solid #211d1b",
                  fontWeight: 800,
                }}
              >
                PIN: {address.zipCode || "N/A"}
              </div>
            </div>

            <div
              style={{
                flexShrink: 0,
                width: 106,
                border: "1.5px solid #211d1b",
                borderRadius: 8,
                padding: 6,
                textAlign: "center",
                background: "#fff",
              }}
            >
              <svg
                width="90"
                height="90"
                viewBox={`0 0 ${qrViewSize} ${qrViewSize}`}
                shapeRendering="crispEdges"
                role="img"
                aria-label={`Payment QR code for order ${orderCode}`}
                style={{ display: "block", margin: "0 auto" }}
              >
                <rect width={qrViewSize} height={qrViewSize} fill="#fff" />
                {qrMatrix.map((row, r) =>
                  row.map((cell, c) =>
                    cell === 1 ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c + qrQuiet}
                        y={r + qrQuiet}
                        width="1"
                        height="1"
                        fill="#111"
                      />
                    ) : null
                  )
                )}
              </svg>
              <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.8px", marginTop: 4 }}>
                {cod ? "SCAN TO PAY" : "ORDER QR"}
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "9px 12px",
              borderBottom: "1.5px solid #211d1b",
              background: cod ? "#211d1b" : "#f5eee4",
              color: cod ? "#fff" : "#211d1b",
              fontWeight: 800,
            }}
          >
            <span>{cod ? "CASH ON DELIVERY" : "PREPAID ORDER"}</span>
            <span>{cod ? `COLLECT: ₹${Number(order.total || 0).toFixed(2)}` : `PAID: ₹${Number(order.total || 0).toFixed(2)}`}</span>
          </div>

          <div style={{ padding: "10px 12px", borderBottom: "1.5px solid #211d1b" }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "1px", color: "#6c635c", marginBottom: 6 }}>
              PACKAGE CONTENTS ({totalQty} {totalQty === 1 ? "ITEM" : "ITEMS"})
            </div>
            <div style={{ display: "grid", gap: 4 }}>
              {items.map((item, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>{item.name || "Product"}</span>
                  <strong>x{item.quantity || 1}</strong>
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: "10px 12px", borderBottom: "1.5px solid #211d1b", background: "#faf7f2" }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "1px", color: "#6c635c", marginBottom: 4 }}>
              FROM (SENDER / RETURN ADDRESS)
            </div>
            <div style={{ fontSize: 12, lineHeight: 1.45 }}>
              <strong>{senderAddress.name}</strong>
              <br />
              {senderAddress.addressLine}
              <br />
              {senderAddress.cityStatePin}
              <br />
              Tel: {senderAddress.phone}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", fontSize: 11, color: "#6c635c" }}>
            <span>Date: {formattedDate}</span>
            <span>#{orderCode}</span>
          </div>
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <button type="button" className="sx-pill-btn sx-pill-btn--ghost" onClick={onClose}>
          Close
        </button>
        <button type="button" className="sx-pill-btn sx-pill-btn--accent" onClick={handlePrint}>
          <FiPrinter size={14} aria-hidden="true" /> Print Sticker
        </button>
      </DialogActions>
    </Dialog>
  );
};

export default ShippingLabelDialog;
