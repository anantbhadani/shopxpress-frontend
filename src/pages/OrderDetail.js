import React, { useState, useEffect, useCallback } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Alert, CircularProgress } from "@mui/material";
import { FiArrowLeft, FiChevronRight, FiHeadphones, FiRotateCcw } from "react-icons/fi";
import { toast } from "react-toastify";
import axios from "axios";
import { auth } from "../firebase";
import { API_URL } from "../config/env";
import ReturnOrderDialog from "../components/ReturnOrderDialog";
import {
  formatOrderStatusLabel,
  formatRefundMethodLabel,
  formatRefundStatusLabel,
  getOrderStatusClass,
  getReturnWindowStatus,
} from "../utils/orderStatus";
import { formatAdminOrderDate } from "../utils/shippingLabel";

const OrderDetail = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [returnOpen, setReturnOpen] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      const user = auth?.currentUser;
      if (!user) {
        navigate("/");
        return;
      }

      const token = await user.getIdToken();
      const response = await axios.get(`${API_URL}/orders/${orderId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setOrder(response.data.order);
    } catch (error) {
      console.error("Error loading order:", error);
      toast.error("Failed to load order details.");
      navigate("/orders");
    } finally {
      setLoading(false);
    }
  }, [orderId, navigate]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  if (loading) {
    return (
      <div className="page-shell" style={{ display: "grid", placeItems: "center", minHeight: "65vh" }}>
        <CircularProgress sx={{ color: "#ff633e" }} />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="page-shell">
        <div className="account-page">
          <div className="sx-card sx-card--pad" style={{ maxWidth: 520, margin: "48px auto", textAlign: "center" }}>
            <h1 style={{ fontFamily: "Manrope, sans-serif", fontSize: 24, fontWeight: 800 }}>Order not found</h1>
            <button
              type="button"
              className="sx-pill-btn sx-pill-btn--accent"
              onClick={() => navigate("/orders")}
            >
              <FiArrowLeft aria-hidden="true" /> Back to My Orders
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <section className="page-hero">
        <div className="page-hero__orb" aria-hidden="true" />
        <div className="page-hero__grid" aria-hidden="true" />
        <div className="page-hero__inner">
          <nav className="page-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <FiChevronRight aria-hidden="true" />
            <Link to="/orders">My Orders</Link>
            <FiChevronRight aria-hidden="true" />
            <span aria-current="page">Order #{order.orderId || order.id.slice(0, 8)}</span>
          </nav>
          <div className="page-hero__row">
            <div>
              <span className="eyebrow eyebrow--dark">
                <span className="eyebrow-dot" /> ORDER SUMMARY
              </span>
              <h1>
                Order <em>Details</em>
              </h1>
              <p>Placed on {formatAdminOrderDate(order.createdAt, true)}</p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className={getOrderStatusClass(order.status)}>
                {formatOrderStatusLabel(order.status)}
              </span>
              {order.status === "delivered" && getReturnWindowStatus(order).eligible && (
                <button
                  type="button"
                  className="sx-pill-btn sx-pill-btn--accent"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setReturnOpen(true);
                  }}
                >
                  <FiRotateCcw aria-hidden="true" /> Request Return
                </button>
              )}
              <button
                type="button"
                className="sx-pill-btn sx-pill-btn--ghost"
                onClick={() =>
                  navigate("/support", {
                    state: {
                      orderId: order.id,
                      orderCode: order.orderId || order.id.slice(0, 8),
                      defaultCategory:
                        ["delivered", "return_requested", "return_approved", "returned", "refunded"].includes(order.status)
                          ? "Return / Refund Help"
                          : "Delivery Issue",
                    },
                  })
                }
              >
                <FiHeadphones aria-hidden="true" /> Customer Service
              </button>
              <button
                type="button"
                className="sx-pill-btn sx-pill-btn--ghost"
                onClick={() => navigate("/orders")}
              >
                <FiArrowLeft aria-hidden="true" /> Back to My Orders
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="account-page">
        <div className="sx-cart-grid">
          <div className="sx-card sx-card--pad">
            <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 20, fontWeight: 800, margin: "0 0 16px" }}>
              Order Items
            </h2>
            <div className="sx-table-wrap">
              <table className="sx-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Quantity</th>
                    <th>Price</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items?.map((item, index) => (
                    <tr key={index}>
                      <td style={{ fontWeight: 700 }}>{item.name}</td>
                      <td>{item.quantity}</td>
                      <td>₹{Number(item.price || 0).toFixed(2)}</td>
                      <td style={{ fontWeight: 700 }}>₹{Number(item.subtotal || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: "grid", gap: 20 }}>
            <div className="sx-card sx-card--pad">
              <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 18, fontWeight: 800, margin: "0 0 12px" }}>
                Shipping Address
              </h2>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: "#5f5751" }}>
                <strong style={{ color: "#211d1b" }}>{order.shippingAddress?.fullName}</strong>
                <br />
                {order.shippingAddress?.address}
                <br />
                {order.shippingAddress?.city}, {order.shippingAddress?.state} -{" "}
                {order.shippingAddress?.zipCode}
                {order.shippingAddress?.country ? (
                  <>
                    <br />
                    {order.shippingAddress.country}
                  </>
                ) : null}
                <br />
                Phone: {order.shippingAddress?.phone}
              </p>
            </div>

            <div className="sx-card sx-card--pad">
              <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 18, fontWeight: 800, margin: "0 0 14px" }}>
                Payment Breakdown
              </h2>
              <div className="sx-summary-row">
                <span>Subtotal</span>
                <span>₹{Number(order.subtotal || 0).toFixed(2)}</span>
              </div>
              <div className="sx-summary-row">
                <span>Tax (10%)</span>
                <span>₹{Number(order.tax || 0).toFixed(2)}</span>
              </div>
              <div className="sx-summary-row">
                <span>Shipping</span>
                <span>₹{Number(order.shipping || 0).toFixed(2)}</span>
              </div>
              <div className="sx-summary-total">
                <span>Total</span>
                <span>₹{Number(order.total || 0).toFixed(2)}</span>
              </div>
            </div>

            {order.returnRequest && (
              <div className="sx-card sx-card--pad">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 18, fontWeight: 800, margin: 0 }}>
                    Return &amp; Refund Tracker
                  </h2>
                  {order.returnRequest.returnCode && (
                    <span className="sx-ticket-id-badge">{order.returnRequest.returnCode}</span>
                  )}
                </div>

                {order.status === "return_rejected" ? (
                  <Alert severity="error" sx={{ mb: 1.5, borderRadius: "12px" }}>
                    <strong>Return Declined</strong>
                    {order.returnRequest.rejectionReason
                      ? `: ${order.returnRequest.rejectionReason}`
                      : ". Contact Customer Service if you need clarification."}
                  </Alert>
                ) : (
                  <div style={{ display: "grid", gap: 6, marginBottom: 12, padding: "10px 12px", borderRadius: 12, background: "#f7f2ea", fontSize: 12, fontWeight: 700 }}>
                    {[
                      { label: "1. Request Submitted", active: ["return_requested", "return_approved", "returned", "refunded"].includes(order.status) },
                      { label: "2. Return Approved · Pickup Scheduled", active: ["return_approved", "returned", "refunded"].includes(order.status) },
                      { label: "3. Item Received & Stock Verified", active: ["returned", "refunded"].includes(order.status) },
                      {
                        label:
                          order.returnRequest.preferredResolution === "replacement"
                            ? "4. Replacement Dispatch Ready"
                            : `4. Refund: ${order.status === "refunded" ? "Refund Completed" : formatRefundStatusLabel(order.returnRequest.refundStatus)}`,
                        active:
                          order.status === "refunded" ||
                          order.returnRequest.refundStatus === "completed" ||
                          order.returnRequest.refundStatus === "initiated",
                      },
                    ].map((step) => (
                      <div key={step.label} style={{ color: step.active ? "#1e6b34" : "#8b8178" }}>
                        {step.active ? "✓ " : "○ "}
                        {step.label}
                      </div>
                    ))}
                  </div>
                )}

                <p style={{ margin: "0 0 6px", fontSize: 13 }}>
                  <strong>Order Status:</strong> {formatOrderStatusLabel(order.status)}
                </p>
                <p style={{ margin: "0 0 6px", fontSize: 13 }}>
                  <strong>Reason:</strong> {order.returnRequest.reason}
                </p>
                <p style={{ margin: "0 0 6px", fontSize: 13, textTransform: "capitalize" }}>
                  <strong>Resolution:</strong> {order.returnRequest.preferredResolution || "refund"}
                </p>
                {order.returnRequest.preferredResolution !== "replacement" && (
                  <>
                    <p style={{ margin: "0 0 6px", fontSize: 13 }}>
                      <strong>Refund Amount:</strong> ₹
                      {Number(order.returnRequest.refundAmount ?? order.total ?? 0).toFixed(2)}
                    </p>
                    <p style={{ margin: "0 0 6px", fontSize: 13 }}>
                      <strong>Refund Method:</strong>{" "}
                      {formatRefundMethodLabel(order.returnRequest.refundMethod)}
                      {order.returnRequest.refundDestination
                        ? ` (${order.returnRequest.refundDestination})`
                        : ""}
                    </p>
                    <p style={{ margin: "0 0 6px", fontSize: 13 }}>
                      <strong>Refund Status:</strong>{" "}
                      {formatRefundStatusLabel(order.returnRequest.refundStatus)}
                      {order.returnRequest.refundReference
                        ? ` · Ref: ${order.returnRequest.refundReference}`
                        : ""}
                    </p>
                  </>
                )}
                {Array.isArray(order.returnRequest.items) && order.returnRequest.items.length > 0 && (
                  <p style={{ margin: "0 0 6px", fontSize: 13, color: "#5f5751" }}>
                    <strong>Items:</strong>{" "}
                    {order.returnRequest.items
                      .map((it) => `${it.name} (x${it.quantity})`)
                      .join(", ")}
                  </p>
                )}
                {order.returnRequest.comments && (
                  <p style={{ margin: 0, fontSize: 13, color: "#5f5751" }}>
                    <strong>Notes:</strong> {order.returnRequest.comments}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <ReturnOrderDialog
        open={returnOpen}
        order={order}
        onClose={() => setReturnOpen(false)}
        onSuccess={loadOrder}
      />
    </div>
  );
};

export default OrderDetail;
