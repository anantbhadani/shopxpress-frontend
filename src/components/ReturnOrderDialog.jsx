import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import { FiRotateCcw } from "react-icons/fi";
import { toast } from "react-toastify";
import axios from "axios";
import { auth } from "../firebase";
import { API_URL } from "../config/env";
import { getReturnWindowStatus, RETURN_WINDOW_DAYS } from "../utils/orderStatus";

const RETURN_REASONS = [
  "Damaged or defective item",
  "Wrong item delivered",
  "Missing parts or accessories",
  "Quality did not match expectation",
  "Size or fit issue",
  "No longer needed",
];

const ReturnOrderDialog = ({ open, order, onClose, onSuccess }) => {
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [preferredResolution, setPreferredResolution] = useState("refund");
  const [refundMethod, setRefundMethod] = useState("upi");
  const [refundDestination, setRefundDestination] = useState("");
  const [itemSelections, setItemSelections] = useState({});
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState("");

  useEffect(() => {
    if (open && order) {
      setReason(RETURN_REASONS[0]);
      setPreferredResolution("refund");
      setRefundMethod("upi");
      setRefundDestination("");
      const defaults = {};
      (order.items || []).forEach((item, idx) => {
        const key = item.productId || `item-${idx}`;
        defaults[key] = {
          selected: true,
          quantity: Number(item.quantity || 1),
        };
      });
      setItemSelections(defaults);
      setComments("");
      setErrorText("");
    }
  }, [open, order]);

  const itemsList = useMemo(() => (order?.items ? order.items : []), [order]);
  const windowInfo = useMemo(() => getReturnWindowStatus(order), [order]);

  const estimatedRefund = useMemo(() => {
    if (!order) return 0;
    const selectedEntries = itemsList.filter((item, idx) => {
      const key = item.productId || `item-${idx}`;
      return itemSelections[key]?.selected;
    });
    if (selectedEntries.length === 0) return 0;

    const isFullOrder =
      selectedEntries.length === itemsList.length &&
      itemsList.every((item, idx) => {
        const key = item.productId || `item-${idx}`;
        return Number(itemSelections[key]?.quantity || 0) === Number(item.quantity || 1);
      });

    if (isFullOrder) {
      return Number(order.total || 0);
    }

    const subtotalSelected = itemsList.reduce((sum, item, idx) => {
      const key = item.productId || `item-${idx}`;
      const sel = itemSelections[key];
      if (!sel?.selected) return sum;
      return sum + Number(item.price || 0) * Number(sel.quantity || 1);
    }, 0);
    const orderSubtotal = Number(order.subtotal || subtotalSelected || 0);
    const taxRatio = orderSubtotal > 0 ? Number(order.tax || 0) / orderSubtotal : 0;
    return Math.min(Number(order.total || subtotalSelected), subtotalSelected * (1 + taxRatio));
  }, [order, itemsList, itemSelections]);

  if (!order) return null;

  const orderLabel = `#${order.orderId || String(order.id || "").slice(0, 8)}`;
  const hasSelectedItems = itemsList.length === 0 || itemsList.some((item, idx) => {
    const key = item.productId || `item-${idx}`;
    return itemSelections[key]?.selected;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!hasSelectedItems) {
      setErrorText("Please select at least one item to return.");
      return;
    }
    setErrorText("");
    setSubmitting(true);
    try {
      const token = await auth?.currentUser?.getIdToken();
      const returnItems = itemsList
        .map((item, idx) => {
          const key = item.productId || `item-${idx}`;
          const sel = itemSelections[key];
          if (!sel?.selected || !item.productId) return null;
          return { productId: item.productId, quantity: Number(sel.quantity || 1) };
        })
        .filter(Boolean);

      const payload = {
        reason,
        preferredResolution,
        comments: comments.trim(),
      };
      if (returnItems.length > 0) {
        payload.returnItems = returnItems;
      }
      if (preferredResolution === "refund") {
        payload.refundMethod = refundMethod;
        if (refundDestination.trim()) {
          payload.refundDestination = refundDestination.trim();
        }
      }

      await axios.post(
        `${API_URL}/orders/${order.id}/return`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Return request submitted! Our team will review it shortly.");
      if (onSuccess) onSuccess();
      onClose();
    } catch (error) {
      const msg = error.response?.data?.message || "Failed to submit return request.";
      setErrorText(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      disableRestoreFocus
      maxWidth="sm"
      fullWidth
      PaperProps={{ className: "sx-dialog-paper" }}
    >
      <DialogTitle sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800, display: "flex", alignItems: "center", gap: 1 }}>
        <FiRotateCcw color="#ff633e" aria-hidden="true" /> Request Return ({orderLabel})
      </DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent>
          {errorText && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: "12px" }}>
              {errorText}
            </Alert>
          )}
          <Alert severity={windowInfo.expired ? "warning" : "info"} sx={{ mb: 2, borderRadius: "12px" }}>
            {windowInfo.expired
              ? `The ${RETURN_WINDOW_DAYS}-day return window for this order has expired.`
              : `Eligible within our ${RETURN_WINDOW_DAYS}-day return policy (${windowInfo.daysLeft} ${windowInfo.daysLeft === 1 ? "day" : "days"} remaining).`}
          </Alert>

          {itemsList.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.6, color: "#77716c", marginBottom: 6 }}>
                Items to Return
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {itemsList.map((item, idx) => {
                  const key = item.productId || `item-${idx}`;
                  const maxQty = Number(item.quantity || 1);
                  const state = itemSelections[key] || { selected: true, quantity: maxQty };
                  return (
                    <div
                      key={key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "8px 12px",
                        borderRadius: 12,
                        border: "1px solid rgba(33,29,27,0.1)",
                        background: "#fffdfa",
                      }}
                    >
                      <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", flex: 1 }}>
                        <Checkbox
                          size="small"
                          checked={Boolean(state.selected)}
                          onChange={(e) =>
                            setItemSelections((prev) => ({
                              ...prev,
                              [key]: { ...state, selected: e.target.checked },
                            }))
                          }
                        />
                        <span style={{ fontSize: 13, fontWeight: 700 }}>
                          {item.name}
                          <span style={{ display: "block", fontSize: 11, fontWeight: 500, color: "#77716c" }}>
                            ₹{Number(item.price || 0).toFixed(2)} each · Ordered: {maxQty}
                          </span>
                        </span>
                      </label>
                      {maxQty > 1 && state.selected && (
                        <Select
                          size="small"
                          value={state.quantity}
                          aria-label={`Return quantity for ${item.name}`}
                          onChange={(e) =>
                            setItemSelections((prev) => ({
                              ...prev,
                              [key]: { ...state, quantity: Number(e.target.value) },
                            }))
                          }
                        >
                          {Array.from({ length: maxQty }, (_, n) => n + 1).map((qty) => (
                            <MenuItem key={qty} value={qty}>
                              Qty: {qty}
                            </MenuItem>
                          ))}
                        </Select>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <FormControl fullWidth margin="normal" required>
            <InputLabel id="return-reason-label" htmlFor="return-reason-input">
              Reason for Return
            </InputLabel>
            <Select
              labelId="return-reason-label"
              id="return-reason"
              label="Reason for Return"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              inputProps={{ id: "return-reason-input" }}
            >
              {RETURN_REASONS.map((item) => (
                <MenuItem key={item} value={item}>
                  {item}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth margin="normal" required>
            <InputLabel id="return-resolution-label" htmlFor="return-resolution-input">
              Preferred Resolution
            </InputLabel>
            <Select
              labelId="return-resolution-label"
              id="return-resolution"
              label="Preferred Resolution"
              value={preferredResolution}
              onChange={(e) => setPreferredResolution(e.target.value)}
              inputProps={{ id: "return-resolution-input" }}
            >
              <MenuItem value="refund">Refund (Est. ₹{estimatedRefund.toFixed(2)})</MenuItem>
              <MenuItem value="replacement">Product Replacement</MenuItem>
            </Select>
          </FormControl>

          {preferredResolution === "refund" && (
            <>
              <FormControl fullWidth margin="normal">
                <InputLabel id="refund-method-label" htmlFor="refund-method-input">
                  Refund Payout Method (for COD orders)
                </InputLabel>
                <Select
                  labelId="refund-method-label"
                  id="refund-method"
                  label="Refund Payout Method (for COD orders)"
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value)}
                  inputProps={{ id: "refund-method-input" }}
                >
                  <MenuItem value="upi">UPI ID (Instant Transfer)</MenuItem>
                  <MenuItem value="bank_transfer">Bank Account Transfer (NEFT/IMPS)</MenuItem>
                  <MenuItem value="store_credit">ShopXpress Store Credit</MenuItem>
                </Select>
              </FormControl>

              {refundMethod !== "store_credit" && (
                <TextField
                  fullWidth
                  margin="normal"
                  label={refundMethod === "upi" ? "UPI ID (optional)" : "Bank Account / IFSC Note (optional)"}
                  placeholder={refundMethod === "upi" ? "e.g. yourname@okicici" : "Account holder & last 4 digits / IFSC"}
                  value={refundDestination}
                  onChange={(e) => setRefundDestination(e.target.value)}
                  inputProps={{ maxLength: 120 }}
                />
              )}
            </>
          )}

          <TextField
            fullWidth
            margin="normal"
            multiline
            rows={3}
            label="Additional Details (optional)"
            placeholder="Describe the issue with the product or packaging..."
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            inputProps={{ maxLength: 1000 }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <button type="button" className="sx-pill-btn sx-pill-btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="sx-pill-btn sx-pill-btn--accent"
            disabled={submitting || windowInfo.expired || !hasSelectedItems}
          >
            {submitting ? "Submitting..." : "Submit Return Request"}
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default ReturnOrderDialog;
